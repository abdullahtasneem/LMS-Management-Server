/**
 * Authentication Middleware
 * Manages user sessions, JWT verification, live StaffMember access revocation checks,
 * immediate token/session invalidation, and populates req.user.
 */

const jwt = require('jsonwebtoken');
const userRepository = require('../repositories/user.repository');
const hrRepository = require('../repositories/hr.repository');
const logger = require('../utils/logger');

const ACCESS_REVOKED_MSG =
  'আপনার সফটওয়্যার লগইন এক্সেস সাময়িকভাবে বন্ধ করা হয়েছে। প্রতিষ্ঠানের অ্যাডমিনের সাথে যোগাযোগ করুন।';

async function hydrateStaffPermissions(user) {
  if (!user) return user;
  const linkedStaff = await hrRepository.findByUserId(user.id);
  if (linkedStaff && linkedStaff.customPermissions && typeof linkedStaff.customPermissions === 'object') {
    const baseCustom = (user.customPermissions && typeof user.customPermissions === 'object') ? user.customPermissions : {};
    return {
      ...user,
      customPermissions: { ...linkedStaff.customPermissions, ...baseCustom },
    };
  }
  return user;
}

async function isUserAccessRevoked(user, decodedToken = null) {
  if (!user) return true;
  if (user.status !== 'ACTIVE') return true;

  // Reject stale JWT tokens issued prior to access revocation
  if (decodedToken && (decodedToken.tokenVersion || 0) < (user.tokenVersion || 0)) {
    return true;
  }

  // Enforce Staff-First Single Source of Truth on linked StaffMember
  const linkedStaff = await hrRepository.findByUserId(user.id);
  if (linkedStaff && linkedStaff.hasSystemAccess === false) {
    return true;
  }

  return false;
}

function handleRevokedSession(req, res, next) {
  if (req.session && req.session.user) {
    delete req.session.user;
  }
  if (res.clearCookie) {
    res.clearCookie('rizex_token');
  }
  req.user = null;
  res.locals.currentUser = null;

  // Allow auth routes and public routes without redirect loop
  const path = req.path || req.originalUrl || '';
  if (path.startsWith('/auth') || path.startsWith('/login') || path.startsWith('/verify')) {
    return next();
  }

  const isApiRequest =
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json') && !req.headers.accept.includes('text/html'));

  if (isApiRequest) {
    return res.status(401).json({
      success: false,
      code: 'ACCESS_REVOKED',
      message: ACCESS_REVOKED_MSG,
    });
  }

  return res.redirect('/auth/login?error=access_revoked');
}

async function authMiddleware(req, res, next) {
  try {
    // 1. Check session or JWT token from cookie or Authorization header
    let token = req.cookies?.rizex_token;
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    // Validate active session user against live access status (never trust stale session!)
    if (!token && req.session?.user) {
      let liveUser = await userRepository.findById(req.session.user.id);
      if (await isUserAccessRevoked(liveUser)) {
        logger.warn(`Revoked session invalidated for user ${req.session.user.id}`);
        return handleRevokedSession(req, res, next);
      }
      liveUser = await hydrateStaffPermissions(liveUser);
      req.session.user = liveUser;
      req.user = liveUser;
      res.locals.currentUser = liveUser;
      return next();
    }

    if (!token) {
      // Guest / unauthenticated preview
      req.user = null;
      res.locals.currentUser = null;
      return next();
    }

    const secret = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
    const decoded = jwt.verify(token, secret);

    const user = await userRepository.findById(decoded.userId);
    if (await isUserAccessRevoked(user, decoded)) {
      logger.warn(`Revoked/inactive token rejected for userId=${decoded.userId}`);
      return handleRevokedSession(req, res, next);
    }

    // Verify tenant isolation (a user cannot access another tenant's subdomain unless superadmin)
    if (req.tenantId && user.tenantId && user.tenantId !== req.tenantId && user.role !== 'SUPER_ADMIN') {
      logger.warn(`Tenant boundary violation attempt: User ${user.id} tried accessing tenant ${req.tenantId}`);
      req.user = null;
      res.locals.currentUser = null;
      return res.status(403).render('errors/403', {
        title: 'Access Denied',
        message: 'You are not authorized to access this institution portal.',
      });
    }

    const hydratedUser = await hydrateStaffPermissions(user);
    req.user = hydratedUser;
    res.locals.currentUser = hydratedUser;
    next();
  } catch (error) {
    logger.debug('Auth token verification skipped or expired:', error.message);
    req.user = null;
    res.locals.currentUser = null;
    next();
  }
}

/**
 * Requires an authenticated user session
 */
function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    return res.redirect('/auth/login');
  }
  next();
}

module.exports = {
  authMiddleware,
  requireAuth,
  isUserAccessRevoked,
  ACCESS_REVOKED_MSG,
};
