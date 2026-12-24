/**
 * Permission & Access Control Service
 * Two-Level Dynamic Authorization Engine:
 * - Level 1: Tenant Feature Gate (Super Admin Subscription & Feature Overrides)
 * - Level 2: Role Permission Matrix (Institute Admin Role Privileges)
 */

const _permissionRepository_mod = require('../repositories/permission.repository');


const permissionRepository = _permissionRepository_mod?.default || _permissionRepository_mod;
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const { resolveTenantFeatures, FEATURE_FLAGS } = require('../config/featureFlags');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Mapping of permission prefixes to required Level-1 Tenant Features
const PERMISSION_FEATURE_DEPENDENCIES = {
  'payroll.view': FEATURE_FLAGS.MODULE_STAFF_PAYROLL,
  'payroll.manage': FEATURE_FLAGS.MODULE_STAFF_PAYROLL,

  'fees.view': FEATURE_FLAGS.MODULE_FEES_COLLECTION,
  'fees.collect': FEATURE_FLAGS.MODULE_FEES_COLLECTION,
  'fees.manage': FEATURE_FLAGS.MODULE_FEES_COLLECTION,

  'exams.view': FEATURE_FLAGS.MODULE_EXAMINATION_RESULTS,
  'exams.marks_entry': FEATURE_FLAGS.MODULE_EXAMINATION_RESULTS,
  'exams.manage': FEATURE_FLAGS.MODULE_EXAMINATION_RESULTS,

  'communication.view': FEATURE_FLAGS.MODULE_SMS_GATEWAY,
  'communication.send': FEATURE_FLAGS.MODULE_SMS_GATEWAY,

  'lms.view': FEATURE_FLAGS.MODULE_LMS,
  'lms.manage': FEATURE_FLAGS.MODULE_LMS,

  'attendance.view': FEATURE_FLAGS.MODULE_ATTENDANCE,
  'attendance.mark': FEATURE_FLAGS.MODULE_ATTENDANCE,

  'public_website.view': FEATURE_FLAGS.MODULE_PUBLIC_WEBSITE,
  'public_website.edit': FEATURE_FLAGS.MODULE_PUBLIC_WEBSITE,
  'public_website.manage': FEATURE_FLAGS.MODULE_PUBLIC_WEBSITE,
  'cms.manage': FEATURE_FLAGS.MODULE_PUBLIC_WEBSITE,
  'website.manage': FEATURE_FLAGS.MODULE_PUBLIC_WEBSITE,
};

const PERMISSION_ALIASES = {
  'website.manage': ['website.manage', 'public_website.manage', 'can_manage_website'],
  'can_manage_website': ['can_manage_website', 'website.manage', 'public_website.manage'],
  'can_manage_cms': ['can_manage_cms', 'cms.manage'],
  'cms.manage': ['cms.manage', 'can_manage_cms'],
  'public_website.manage': ['public_website.manage', 'website.manage', 'can_manage_website'],
};

class PermissionService {
  /**
   * Resolve active features for a tenant (Defaults + Plan + Overrides)
   */
  async getTenantFeatures(tenantOrId) {
    let tenant = typeof tenantOrId === 'string' ? await tenantRepository.findById(tenantOrId) : tenantOrId;
    if (!tenant) {
      // Fallback: check by subdomain
      if (typeof tenantOrId === 'string') {
        tenant = await tenantRepository.findBySubdomain(tenantOrId);
      }
    }

    if (!tenant) {
      return {};
    }

    const planFeatures = tenant.plan?.features || {};
    return resolveTenantFeatures(tenant.instituteType, planFeatures, tenant.featureOverrides);
  }

  /**
   * Check if a specific module/feature is active for a tenant (Level 1)
   */
  async hasFeature(tenantOrId, featureKey) {
    if (!featureKey) return true;
    const features = await this.getTenantFeatures(tenantOrId);
    return Boolean(features[featureKey]);
  }

  /**
   * Synchronous check when features map is already pre-resolved on req/res.locals
   */
  hasFeatureSync(preloadedFeatures, featureKey) {
    if (!featureKey) return true;
    if (!preloadedFeatures) return false;
    return Boolean(preloadedFeatures[featureKey]);
  }

  /**
   * Synchronous check for EJS templates (using pre-resolved features & memory perms)
   */
  canSync(tenant, roleOrUser, permissionKey, features = {}) {
    const role = typeof roleOrUser === 'string' ? roleOrUser : roleOrUser?.role;
    const customPermissions = typeof roleOrUser === 'object' ? roleOrUser?.customPermissions : null;
    if (!role) return false;
    if (role === 'SUPER_ADMIN') return true;

    // Level 1: Feature check
    const requiredFeature = PERMISSION_FEATURE_DEPENDENCIES[permissionKey];
    if (requiredFeature && features && features[requiredFeature] === false) {
      return false;
    }

    if (role === 'INSTITUTE_ADMIN') return true;

    // Per-user granular custom permissions take precedence over role defaults
    if (customPermissions && typeof customPermissions === 'object') {
      const candidates = PERMISSION_ALIASES[permissionKey] || [permissionKey];
      for (const k of candidates) {
        if (customPermissions[k] !== undefined) {
          return Boolean(customPermissions[k]);
        }
      }
    }

    const tenantId = typeof tenant === 'string' ? tenant : tenant?.id;
    const normalizedKey = (permissionKey === 'website.manage' || permissionKey === 'can_manage_website')
      ? 'public_website.manage'
      : (permissionKey === 'can_manage_cms' ? 'cms.manage' : permissionKey);
    return permissionRepository.hasPermissionSync(tenantId, role, normalizedKey);
  }

  /**
   * Core Access Gate: Evaluates if a user role in a tenant can perform an action
   * @param {string|Object} tenantOrId
   * @param {string|Object} roleOrUser (e.g. 'TEACHER', or user object with role and customPermissions)
   * @param {string} permissionKey (e.g. 'payroll.view', 'fees.collect')
   * @param {Object} [options]
   */
  async can(tenantOrId, roleOrUser, permissionKey, options = {}) {
    const role = typeof roleOrUser === 'string' ? roleOrUser : roleOrUser?.role;
    const customPermissions = typeof roleOrUser === 'object' && roleOrUser?.customPermissions
      ? roleOrUser.customPermissions
      : options.user?.customPermissions;

    if (!role) return false;

    // 1. Super Admin has unrestricted universal privilege
    if (role === 'SUPER_ADMIN') {
      return true;
    }

    const tenantId = typeof tenantOrId === 'string' ? tenantOrId : tenantOrId?.id;

    // 2. Level 1 Feature Gate: Check if the functional module is active for this tenant
    const requiredFeature = PERMISSION_FEATURE_DEPENDENCIES[permissionKey];
    if (requiredFeature) {
      const isFeatureActive = options.features
        ? Boolean(options.features[requiredFeature])
        : await this.hasFeature(tenantOrId, requiredFeature);

      if (!isFeatureActive) {
        return false; // Module disabled by Super Admin / Subscription Plan
      }
    }

    // 3. Institute Admin has full privileges for all active features in their institute
    if (role === 'INSTITUTE_ADMIN') {
      return true;
    }

    // 4. Per-user granular custom permissions take precedence over role defaults
    if (customPermissions && typeof customPermissions === 'object') {
      const candidates = PERMISSION_ALIASES[permissionKey] || [permissionKey];
      for (const k of candidates) {
        if (customPermissions[k] !== undefined) {
          return Boolean(customPermissions[k]);
        }
      }
    }

    // 5. Level 2 Role Matrix Gate: Check specific role privileges configured by Institute Admin
    const normalizedRole = role === 'GUARDIAN' ? 'PARENT' : role;
    const normalizedKey = (permissionKey === 'website.manage' || permissionKey === 'can_manage_website')
      ? 'public_website.manage'
      : (permissionKey === 'can_manage_cms' ? 'cms.manage' : permissionKey);
    return permissionRepository.hasPermission(tenantId, normalizedRole, normalizedKey);
  }

  /**
   * Get full metadata & current matrix for Institute Admin Permission UI
   */
  async getMatrixData(tenantId) {
    const modules = permissionRepository.getModules();
    const matrix = await permissionRepository.getMatrix(tenantId);
    const tenant = await tenantRepository.findById(tenantId);
    const features = await this.getTenantFeatures(tenant || tenantId);

    return {
      modules,
      matrix,
      features,
      tenant,
      allKeys: permissionRepository.getAllKeys(),
    };
  }

  /**
   * Save updated permissions from matrix form
   */
  async updateMatrix(tenantId, permissionsMap) {
    return permissionRepository.batchUpdate(tenantId, permissionsMap);
  }

  /**
   * Reset role permissions to sensible defaults
   */
  async resetToDefaults(tenantId) {
    return permissionRepository.resetToDefaults(tenantId);
  }

  /**
   * Super Admin toggling of tenant features (Level 1)
   */
  async updateTenantFeatures(tenantId, featuresMap) {
    return tenantRepository.batchUpdateFeatures(tenantId, featuresMap);
  }
}

export default new PermissionService();
