/**
 * Unified 3-Tier Website & CMS Authorization Middleware
 */

import { Request, Response, NextFunction } from 'express';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _permissionService_mod = require('../services/permission.service');
const permissionService = _permissionService_mod?.default || _permissionService_mod;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { getRoleDashboardUrl } = require('./rbac.middleware');
import logger from '../utils/logger';

const CMS_ALLOWED_ROLES = new Set([
  'SUPER_ADMIN',
  'INSTITUTE_ADMIN',
  'CO_ADMIN',
  'OFFICE_STAFF',
  'ACCOUNTANT',
  'LIBRARIAN',
  'STAFF',
  'TEACHER',
]);

export const CMS_PERMISSION_KEYS = [
  'website.manage',
  'cms.manage',
  'public_website.manage',
  'public_website.edit',
  'public_website.view',
  'can_manage_website',
  'can_manage_cms',
  'settings.manage',
];

export function isTenantCmsEnabled(
  tenant: any,
  features: Record<string, any> = {},
  tenantConfig: Record<string, any> = {}
): boolean {
  if (tenant && tenant.cmsEnabled === false) return false;
  if (features && features.MODULE_PUBLIC_WEBSITE === false) return false;
  if (
    tenantConfig &&
    tenantConfig.modules &&
    tenantConfig.modules.enablePublicWebsite === false
  ) {
    return false;
  }
  return true;
}

export function hasAnyCmsPermissionSync(
  tenant: any,
  user: any,
  features: Record<string, any> = {}
): boolean {
  if (!user) return false;
  const role = String(user.role || '').toUpperCase();
  if (role === 'SUPER_ADMIN') return true;
  if (!CMS_ALLOWED_ROLES.has(role)) return false;
  if (role === 'INSTITUTE_ADMIN') return true;

  const custom =
    user.customPermissions && typeof user.customPermissions === 'object'
      ? user.customPermissions
      : null;
  if (custom) {
    for (const key of CMS_PERMISSION_KEYS) {
      if (custom[key] === true) return true;
    }
  }

  for (const key of [
    'cms.manage',
    'public_website.manage',
    'public_website.edit',
    'public_website.view',
    'website.manage',
    'settings.manage',
  ]) {
    if (permissionService.canSync(tenant, user, key, features)) {
      return true;
    }
  }
  return false;
}

async function hasAnyCmsPermission(
  tenant: any,
  user: any,
  features: Record<string, any> = {}
): Promise<boolean> {
  if (!user) return false;
  const role = String(user.role || '').toUpperCase();
  if (role === 'SUPER_ADMIN') return true;
  if (!CMS_ALLOWED_ROLES.has(role)) return false;
  if (role === 'INSTITUTE_ADMIN') return true;

  for (const key of CMS_PERMISSION_KEYS) {
    const ok = await permissionService.can(tenant, user, key, { features, user });
    if (ok) return true;
  }
  return false;
}

export function canAccessCmsSync({
  user,
  tenant,
  features = {},
  tenantConfig = {},
}: {
  user: any;
  tenant: any;
  features?: Record<string, any>;
  tenantConfig?: Record<string, any>;
}): boolean {
  if (!user) return false;
  const role = String(user.role || '').toUpperCase();
  if (role === 'SUPER_ADMIN') return true;
  if (!CMS_ALLOWED_ROLES.has(role)) return false;
  if (user.tenantId && tenant && tenant.id && user.tenantId !== tenant.id) return false;
  if (!isTenantCmsEnabled(tenant, features, tenantConfig)) return false;
  return hasAnyCmsPermissionSync(tenant, user, features);
}

export function requireCmsAccess(req: Request, res: Response, next: NextFunction): void {
  (async () => {
    const isApiRequest =
      req.xhr ||
      (req.headers.accept?.includes('application/json') &&
        !req.headers.accept?.includes('text/html'));
    const user = req.user || (req.session && req.session.user);

    if (!user) {
      if (isApiRequest) {
        return res.status(401).json({ success: false, message: 'Authentication required.' });
      }
      return res.redirect(
        `/auth/login?redirect=${encodeURIComponent(req.originalUrl || req.url)}`
      );
    }

    const role = String(user.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN') {
      return next();
    }

    if (!CMS_ALLOWED_ROLES.has(role)) {
      logger.warn(`[CmsAccess] Role ${role} denied for ${req.originalUrl}`);
      if (isApiRequest) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Unauthorized role for Website & CMS.',
        });
      }
      return res.status(403).render('errors/403', {
        title: 'Access Forbidden',
        message: 'আপনার রোল এই ওয়েবসাইট ও CMS প্যানেলে প্রবেশের জন্য অনুমোদিত নয়।',
        userRole: user.role,
        suggestedUrl: getRoleDashboardUrl(user, req.tenant?.subdomain || 'school'),
      });
    }

    if (user.tenantId && req.tenant && req.tenant.id !== user.tenantId) {
      logger.warn(
        `[CmsAccess] Cross-tenant access blocked: user ${user.id} (${user.tenantId}) -> ${req.tenant.id}`
      );
      if (isApiRequest) {
        return res.status(403).json({
          success: false,
          message: 'Cross-tenant CMS access is strictly prohibited.',
        });
      }
      return res.status(403).render('errors/403', {
        layout: false,
        title: 'Access Denied',
        message: 'Cross-tenant CMS access is strictly prohibited.',
        userRole: user.role,
      });
    }

    const features = req.features || res.locals.features || {};
    const tenantConfig = req.tenantConfig || res.locals.config || {};
    if (!isTenantCmsEnabled(req.tenant, features, tenantConfig)) {
      logger.warn(
        `[CmsAccess] Tenant ${req.tenant?.id} has Website/CMS disabled by Super Admin.`
      );
      if (isApiRequest) {
        return res.status(403).json({
          success: false,
          message: 'Website & CMS module is disabled for this institution.',
        });
      }
      return res.status(403).render('errors/403', {
        title: 'Module Disabled',
        message: 'এই প্রতিষ্ঠানের জন্য ওয়েবসাইট ও CMS মডিউল সুপার অ্যাডমিন কর্তৃক বন্ধ রয়েছে।',
        userRole: user.role,
        suggestedUrl: getRoleDashboardUrl(user, req.tenant?.subdomain || 'school'),
      });
    }

    const allowed = await hasAnyCmsPermission(req.tenant, user, features);
    if (!allowed) {
      logger.warn(
        `[CmsAccess] User ${user.id} (${role}) lacks CMS/Website delegation permission.`
      );
      if (isApiRequest) {
        return res.status(403).json({
          success: false,
          message: 'You do not have Website/CMS delegation permission.',
        });
      }
      return res.status(403).render('errors/403', {
        title: 'Access Forbidden',
        message:
          'ওয়েবসাইট ও CMS পরিচালনার জন্য আপনার অ্যাকাউন্টে পারমিশন (Website/CMS Delegation) দেওয়া হয়নি।',
        userRole: user.role,
        suggestedUrl: getRoleDashboardUrl(user, req.tenant?.subdomain || 'school'),
      });
    }

    return next();
  })().catch(next);
}
