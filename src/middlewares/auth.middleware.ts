/**
 * Authentication Middleware
 * Manages user sessions, JWT verification, live StaffMember access revocation checks,
 * immediate token/session invalidation, and populates req.user.
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../config/auth';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _userRepository_mod = require('../repositories/user.repository');
const userRepository = _userRepository_mod?.default || _userRepository_mod;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _hrRepository_mod = require('../repositories/hr.repository');
const hrRepository = _hrRepository_mod?.default || _hrRepository_mod;
import logger from '../utils/logger';

export const ACCESS_REVOKED_MSG =
  'আপনার সফটওয়্যার লগইন এক্সেস সাময়িকভাবে বন্ধ করা হয়েছে। প্রতিষ্ঠানের অ্যাডমিনের সাথে যোগাযোগ করুন।';

async function hydrateStaffPermissions(user: any): Promise<any> {
  if (!user) return user;
  const linkedStaff = await hrRepository.findByUserId(user.id);
  if (
    linkedStaff &&
    linkedStaff.customPermissions &&
    typeof linkedStaff.customPermissions === 'object'
  ) {
    const baseCustom =
      user.customPermissions && typeof user.customPermissions === 'object'
        ? user.customPermissions
        : {};
    return {
      ...user,
      customPermissions: { ...linkedStaff.customPermissions, ...baseCustom },
    };
  }
  return user;
}

export async function isUserAccessRevoked(
  user: any,
  decodedToken: { tokenVersion?: number } | null = null
): Promise<boolean> {
  if (!user) return true;
  if (user.status !== 'ACTIVE') return true;

  if (decodedToken && (decodedToken.tokenVersion || 0) < (user.tokenVersion || 0)) {
    return true;
  }

  const linkedStaff = await hrRepository.findByUserId(user.id);
  if (linkedStaff && linkedStaff.hasSystemAccess === false) {
    return true;
  }

  return false;
}

function handleRevokedSession(req: Request, res: Response, next: NextFunction) {
  if (req.session && req.session.user) {
    delete req.session.user;
  }
  if (res.clearCookie) {
    res.clearCookie('rizex_token');
  }
  req.user = undefined;
  res.locals.currentUser = null;

  const reqPath = req.path || req.originalUrl || '';
  if (
    reqPath.startsWith('/auth') ||
    reqPath.startsWith('/login') ||
    reqPath.startsWith('/verify')
  ) {
    return next();
  }

  const isApiRequest =
    req.xhr ||
    (req.headers.accept &&
      req.headers.accept.includes('application/json') &&
      !req.headers.accept.includes('text/html'));

  if (isApiRequest) {
    return res.status(401).json({
      success: false,
      code: 'ACCESS_REVOKED',
      message: ACCESS_REVOKED_MSG,
    });
  }

  return res.redirect('/auth/login?error=access_revoked');
}

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // 0. Check Better Auth session first
    try {
      const baSession = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });
      if (baSession?.user?.id) {
        const baUser = await userRepository.findById(baSession.user.id);
        if (await isUserAccessRevoked(baUser)) {
          logger.warn(`Revoked Better Auth session rejected for userId=${baSession.user.id}`);
          handleRevokedSession(req, res, next);
          return;
        }
        if (
          req.tenantId &&
          baUser.tenantId &&
          baUser.tenantId !== req.tenantId &&
          baUser.role !== 'SUPER_ADMIN'
        ) {
          req.user = undefined;
          res.locals.currentUser = null;
          res.status(403).render('errors/403', {
            title: 'Access Denied',
            message: 'You are not authorized to access this institution portal.',
          });
          return;
        }
        const hydratedUser = await hydrateStaffPermissions(baUser);
        req.user = hydratedUser;
        res.locals.currentUser = hydratedUser;
        return next();
      }
    } catch {
      // Fall through to legacy session / JWT check
    }

    let token = req.cookies?.rizex_token;
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    if (!token && req.session?.user) {
      let liveUser = await userRepository.findById(req.session.user.id);
      if (await isUserAccessRevoked(liveUser)) {
        logger.warn(`Revoked session invalidated for user ${req.session.user.id}`);
        handleRevokedSession(req, res, next);
        return;
      }
      liveUser = await hydrateStaffPermissions(liveUser);
      req.session.user = liveUser;
      req.user = liveUser;
      res.locals.currentUser = liveUser;
      return next();
    }

    if (!token) {
      req.user = undefined;
      res.locals.currentUser = null;
      return next();
    }

    const secret =
      process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
    const decoded = jwt.verify(token, secret) as {
      userId: string;
      tokenVersion?: number;
    };

    const user = await userRepository.findById(decoded.userId);
    if (await isUserAccessRevoked(user, decoded)) {
      logger.warn(`Revoked/inactive token rejected for userId=${decoded.userId}`);
      handleRevokedSession(req, res, next);
      return;
    }

    if (
      req.tenantId &&
      user.tenantId &&
      user.tenantId !== req.tenantId &&
      user.role !== 'SUPER_ADMIN'
    ) {
      logger.warn(
        `Tenant boundary violation attempt: User ${user.id} tried accessing tenant ${req.tenantId}`
      );
      req.user = undefined;
      res.locals.currentUser = null;
      res.status(403).render('errors/403', {
        title: 'Access Denied',
        message: 'You are not authorized to access this institution portal.',
      });
      return;
    }

    const hydratedUser = await hydrateStaffPermissions(user);
    req.user = hydratedUser;
    res.locals.currentUser = hydratedUser;
    next();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logger.debug('Auth token verification skipped or expired:', msg);
    req.user = undefined;
    res.locals.currentUser = null;
    next();
  }
}

/**
 * Requires an authenticated user session
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    return res.redirect('/auth/login');
  }
  return next();
}
