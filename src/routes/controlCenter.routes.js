const express = require('express');
const router = express.Router();
const controlCenterController = require('../controllers/controlCenter.controller');
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

router.use(authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN'));
router.use((req, res, next) => {
  if (req.user && req.user.role !== 'SUPER_ADMIN' && req.user.tenantId && req.tenant && req.tenant.id !== req.user.tenantId) {
    return res.status(403).render('errors/403', {
      layout: false,
      title: 'Access Denied',
      message: 'Cross-tenant system settings access is strictly prohibited.',
      userRole: req.user.role,
    });
  }
  return next();
});

router.get('/', checkPermission('system.manage', 'settings.view', 'settings.manage'), (req, res, next) => controlCenterController.index(req, res, next));
router.post('/general', checkPermission('system.manage', 'settings.manage'), (req, res, next) => controlCenterController.saveGeneral(req, res, next));
router.post('/modules', checkPermission('system.manage', 'settings.manage'), (req, res, next) => controlCenterController.saveModules(req, res, next));
router.post('/exam', checkPermission('system.manage', 'settings.manage'), (req, res, next) => controlCenterController.saveExamConfig(req, res, next));
router.post('/shifts', checkPermission('system.manage', 'settings.manage'), (req, res, next) => controlCenterController.saveShifts(req, res, next));
router.post('/documents', checkPermission('system.manage', 'settings.manage'), (req, res, next) => controlCenterController.saveDocumentsConfig(req, res, next));
router.post('/sidebar-config', checkPermission('system.manage', 'settings.manage'), (req, res, next) => controlCenterController.saveSidebarConfig(req, res, next));
router.get('/custom-fields', checkPermission('system.manage', 'settings.view', 'settings.manage'), (req, res, next) => controlCenterController.listCustomFields(req, res, next));
router.post('/custom-fields', checkPermission('system.manage', 'settings.manage'), (req, res, next) => controlCenterController.createCustomField(req, res, next));
router.delete('/custom-fields/:id', checkPermission('system.manage', 'settings.manage'), (req, res, next) => controlCenterController.deleteCustomField(req, res, next));

const institutePolicyService = require('../services/institutePolicy.service');

router.get('/policies', checkPermission('system.manage', 'settings.view', 'settings.manage'), (req, res) => {
  const policy = institutePolicyService.getPolicy(req.tenant || {});
  const allowedMenus = institutePolicyService.getAllowedMenus(req.tenant?.instituteType);
  res.json({ success: true, policy, allowedMenus });
});

router.post('/policies', checkPermission('system.manage', 'settings.manage'), (req, res) => {
  const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
  const policy = institutePolicyService.updatePolicy(req.tenant || {}, req.body || {}, isSuperAdmin);
  res.json({ success: true, policy });
});

module.exports = router;
