/**
 * Permission Controller
 * Manages Institute Admin Role Permission Matrix UI & Save Actions
 */

const _permissionService_mod = require('../services/permission.service');


const permissionService = _permissionService_mod?.default || _permissionService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class PermissionController {
  /**
   * Render Role Permission Matrix Console
   */
  async index(req, res, next) {
    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      const matrixData = await permissionService.getMatrixData(tenantId);

      const isApiRequest = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));

      if (isApiRequest) {
        return res.json({
          success: true,
          ...matrixData,
        });
      }

      res.render('settings/permissions/index', {
        title: 'রোল ও ফিচার অ্যাক্সেস মেট্রিক্স (Role Permission Matrix)',
        activeMenu: 'settings-permissions',
        modules: matrixData.modules,
        matrix: matrixData.matrix,
        features: matrixData.features,
        tenant: req.tenant || matrixData.tenant,
        currentUser: req.user,
      });
    } catch (err) {
      logger.error('Error in PermissionController.index:', err);
      next(err);
    }
  }

  /**
   * Save Updated Permissions Matrix
   */
  async update(req, res, next) {
    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      let permissionsMap = {};

      if (req.body.permissions && typeof req.body.permissions === 'object') {
        permissionsMap = req.body.permissions;
      } else {
        // Parse flat form fields e.g. perm_TEACHER_payroll.view = 'on'
        const roles = ['TEACHER', 'ACCOUNTANT', 'STUDENT', 'GUARDIAN'];
        for (const role of roles) {
          permissionsMap[role] = {};
        }

        for (const [key, val] of Object.entries(req.body)) {
          if (key.startsWith('perm_')) {
            const parts = key.split('_');
            const role = parts[1];
            const permKey = parts.slice(2).join('_');
            if (role && permKey && permissionsMap[role]) {
              permissionsMap[role][permKey] = val === 'on' || val === 'true' || val === true;
            }
          }
        }
      }

      await permissionService.updateMatrix(tenantId, permissionsMap);

      logger.info(`[PermissionController] Updated permissions for tenant ${tenantId}`);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'রোল পারমিশন মেট্রিক্স সফলভাবে সংরক্ষিত হয়েছে।',
          matrix: await permissionService.getMatrixData(tenantId).then((d) => d.matrix),
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'রোল পারমিশন সফলভাবে আপডেট হয়েছে। রোলভিত্তিক অ্যাক্সেস অবিলম্বে কার্যকর করা হয়েছে।',
        };
      }

      res.redirect('/settings/permissions');
    } catch (err) {
      logger.error('Error in PermissionController.update:', err);
      next(err);
    }
  }

  /**
   * Reset Permissions Matrix to Sensible Defaults
   */
  async reset(req, res, next) {
    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      await permissionService.resetToDefaults(tenantId);

      logger.info(`[PermissionController] Reset permissions to defaults for tenant ${tenantId}`);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'ডিফল্ট রোল পারমিশন সফলভাবে পুনরুদ্ধার করা হয়েছে।',
          matrix: await permissionService.getMatrixData(tenantId).then((d) => d.matrix),
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'প্রতিষ্ঠানটির রোল পারমিশন মেট্রিক্স সফলভাবে ডিফল্ট অবস্থায় ফিরিয়ে আনা হয়েছে।',
        };
      }

      res.redirect('/settings/permissions');
    } catch (err) {
      logger.error('Error in PermissionController.reset:', err);
      next(err);
    }
  }
}

export default new PermissionController();
