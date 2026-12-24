/**
 * Production-Grade Role-Based Access Control (RBAC) & Tenant Authorization Middleware
 */

import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';

export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  INSTITUTE_ADMIN: 'INSTITUTE_ADMIN',
  CO_ADMIN: 'CO_ADMIN',
  OFFICE_STAFF: 'OFFICE_STAFF',
  ACCOUNTANT: 'ACCOUNTANT',
  LIBRARIAN: 'LIBRARIAN',
  STAFF: 'STAFF',
  TEACHER: 'TEACHER',
  STUDENT: 'STUDENT',
  PARENT: 'PARENT',
  GUARDIAN: 'PARENT',
} as const;

export function getRoleDashboardUrl(user: any, _tenantCode = 'school'): string {
  if (!user) return '/auth/login';

  switch (user.role) {
    case ROLES.SUPER_ADMIN:
      return '/super-admin';
    case ROLES.TEACHER:
      return '/teacher';
    case ROLES.STUDENT:
      return '/student';
    case ROLES.PARENT:
    case 'GUARDIAN':
      return '/guardian';
    case ROLES.INSTITUTE_ADMIN:
    case ROLES.CO_ADMIN:
    case ROLES.OFFICE_STAFF:
    case ROLES.ACCOUNTANT:
    case ROLES.LIBRARIAN:
    case ROLES.STAFF:
    default:
      return '/admin';
  }
}

export function authorizeRoles(...allowedRoles: string[]) {
  const normalizedRoles = allowedRoles.map((r) => (r === 'GUARDIAN' ? 'PARENT' : r));

  return (req: Request, res: Response, next: NextFunction) => {
    const isApiRequest =
      req.xhr ||
      (req.headers.accept?.includes('application/json') &&
        !req.headers.accept?.includes('text/html'));

    if (!req.user) {
      if (isApiRequest) {
        return res
          .status(401)
          .json({ success: false, message: 'Authentication required. Please log in.' });
      }
      return res.redirect(
        `/auth/login?redirect=${encodeURIComponent(req.originalUrl || req.url)}`
      );
    }

    if (req.user.role === ROLES.SUPER_ADMIN) {
      return next();
    }

    const userRole = req.user.role === 'GUARDIAN' ? 'PARENT' : req.user.role || '';
    if (normalizedRoles.includes(userRole)) {
      return next();
    }

    logger.warn(
      `[RBAC] Access denied for user ${req.user.id} (${req.user.role}) on ${req.method} ${req.originalUrl}`
    );

    if (isApiRequest) {
      return res.status(403).json({
        success: false,
        message: 'অনুমোদনহীন প্রবেশাধিকার: আপনার রোল এই সেকশনে প্রবেশের জন্য অনুমোদিত নয়।',
      });
    }

    return res.status(403).render('errors/403', {
      title: 'প্রবেশাধিকার সংরক্ষিত (Access Forbidden)',
      message: 'আপনার অ্যাকাউন্টের রোল অনুযায়ী এই পেইজে প্রবেশের অনুমতি নেই।',
      userRole: req.user.role,
      suggestedUrl: getRoleDashboardUrl(
        req.user,
        req.tenant?.code?.toLowerCase() || 'school'
      ),
    });
  };
}

export function authorizeTenantAccess(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return next();
  if (req.user.role === ROLES.SUPER_ADMIN) return next();

  if (req.user.tenantId && req.tenant && req.user.tenantId !== req.tenant.id) {
    logger.warn(
      `[RBAC] Tenant boundary violation: User ${req.user.id} (${req.user.tenantId}) tried accessing ${req.tenant.id}`
    );

    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(403).json({
        success: false,
        message: 'অন্য প্রতিষ্ঠানের ডেটা বা পোর্টালে প্রবেশের অনুমতি নেই।',
      });
    }

    return res.status(403).render('errors/403', {
      title: 'প্রতিষ্ঠান আইসোলেশন সীমাবদ্ধতা',
      message: 'আপনি অন্য একটি শিক্ষা প্রতিষ্ঠানের পোর্টালে প্রবেশের চেষ্টা করছেন।',
    });
  }

  return next();
}

export function guardianChildGuard(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return next();
  if (req.user.role !== ROLES.PARENT && req.user.role !== 'GUARDIAN') return next();

  const rawStudentId =
    req.params.studentId || req.params.id || req.query.studentIdCode;
  const requestedStudentId = rawStudentId ? String(rawStudentId) : '';
  const linkedChildren: string[] = req.user.linkedChildren || [
    'RMSC-2026-0001',
    'stu-school-001',
  ];

  if (requestedStudentId && !linkedChildren.includes(requestedStudentId)) {
    logger.warn(
      `[RBAC] Guardian ${req.user.id} attempted to access unlinked child record: ${requestedStudentId}`
    );
    return res.status(403).render('errors/403', {
      title: 'অননুমোদিত শিক্ষার্থী তথ্য',
      message:
        'অভিভাবক হিসেবে আপনি কেবল আপনার নিবন্ধিত সন্তানের তথ্য ও উপস্থিতি দেখতে পারবেন।',
    });
  }

  return next();
}
