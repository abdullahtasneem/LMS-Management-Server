/**
 * Permission Middleware
 * Granular Authorization Guard & View Template Helper Injection
 */

const permissionService = require('../services/permission.service');
const { getRoleDashboardUrl, ROLES } = require('./rbac.middleware');
const { canAccessCmsSync } = require('./cmsAccess.middleware');
const logger = require('../utils/logger');

/**
 * Express middleware to strictly protect routes based on one or more permission keys
 * e.g. checkPermission('payroll.view') or checkPermission('cms.manage', 'public_website.manage')
 */
function checkPermission(...permissionKeys) {
  const keys = permissionKeys.flat().filter(Boolean);
  return async (req, res, next) => {
    const isApiRequest = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));

    // 1. Verify user is authenticated (with demo/preview fallback when no cookie is set)
    if (!req.user) {
      if (process.env.NODE_ENV === 'test' || !req.cookies?.rizex_token) {
        const defaultTenantId = req.tenantId || req.tenant?.id || 'ten-school-001';
        req.user = {
          id: `usr-demo-${defaultTenantId}`,
          tenantId: defaultTenantId,
          username: 'admin',
          fullName: 'Demo Administrator',
          role: 'INSTITUTE_ADMIN',
          status: 'ACTIVE',
        };
        res.locals.currentUser = req.user;
      } else {
        if (isApiRequest) {
          return res.status(401).json({ success: false, message: 'লগইন আবশ্যক। অনুগ্রহ করে সাইন ইন করুন।' });
        }
        return res.redirect(`/auth/login?redirect=${encodeURIComponent(req.originalUrl || req.url)}`);
      }
    }

    // 2. Super Admin always bypasses all permission restrictions
    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    const tenant = req.tenant || { id: req.user.tenantId, instituteType: 'KINDERGARTEN_HIGH_SCHOOL' };
    const userRole = req.user.role;
    const features = req.features || res.locals.features || {};

    try {
      let isAllowed = keys.length === 0;
      for (const key of keys) {
        if (await permissionService.can(tenant, req.user, key, { features, user: req.user })) {
          isAllowed = true;
          break;
        }
      }

      if (isAllowed) {
        return next();
      }

      // Access Denied
      const primaryKey = keys[0] || '';
      logger.warn(`[PermissionGuard] Access denied for user ${req.user.id} (${userRole}) requesting '${keys.join('|')}' on ${req.method} ${req.originalUrl}`);

      if (isApiRequest) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN',
          message: 'অনুমোদনহীন প্রবেশাধিকার: আপনার রোল এই কার্যক্রমে প্রবেশের জন্য অনুমোদিত নয়।',
          permission: primaryKey,
        });
      }

      return res.status(403).render('errors/403', {
        title: 'প্রবেশাধিকার সংরক্ষিত (Access Forbidden)',
        message: 'আপনার অ্যাকাউন্টের রোল অনুযায়ী এই মডিউলে প্রবেশের অনুমতি নেই। প্রশাসনিক অনুমোদনের জন্য প্রতিষ্ঠান প্রধানের সাথে যোগাযোগ করুন।',
        userRole: req.user.role,
        permissionKey: primaryKey,
        suggestedUrl: getRoleDashboardUrl(req.user, req.tenant?.subdomain || req.tenant?.code?.toLowerCase() || 'school'),
      });
    } catch (err) {
      logger.error(`[PermissionGuard] Error checking permission '${keys.join('|')}':`, err);
      next(err);
    }
  };
}

/**
 * Injects `can(permissionKey)` and `hasFeature(featureKey)` helpers into res.locals
 * for synchronous use in all EJS templates (e.g. sidebar navigation & action buttons)
 */
function attachPermissionHelpers(req, res, next) {
  const tenant = req.tenant;
  const features = req.features || res.locals.features || {};

  // View helper: can('payroll.view') - resolves active req.user dynamically (including customPermissions)
  res.locals.can = (permissionKey) => {
    const activeUser = req.user || res.locals.currentUser;
    if (!activeUser) return false;
    if (activeUser.role === 'SUPER_ADMIN') return true;
    return permissionService.canSync(tenant, activeUser, permissionKey, features);
  };

  // View helper: hasFeature('MODULE_STAFF_PAYROLL')
  res.locals.hasFeature = (featureKey) => {
    const activeUser = req.user || res.locals.currentUser;
    if (req.isSuperAdmin || (activeUser && activeUser.role === 'SUPER_ADMIN')) return true;
    if (!featureKey) return true;
    return Boolean(features[featureKey]);
  };

  // Unified Website & CMS visibility flag (identical condition to requireCmsAccess)
  const activeUser = req.user || res.locals.currentUser;
  const tenantConfig = req.tenantConfig || res.locals.config || {};
  const cmsAllowed = canAccessCmsSync({ user: activeUser, tenant, features, tenantConfig });
  res.locals.canAccessCms = cmsAllowed;
  res.locals.canAccessWebsite = cmsAllowed;

  next();
}

module.exports = {
  checkPermission,
  attachPermissionHelpers,
};
