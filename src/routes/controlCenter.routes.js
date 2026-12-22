const express = require('express');
const router = express.Router();
const controlCenterController = require('../controllers/controlCenter.controller');
const { checkPermission } = require('../middlewares/permission.middleware');

router.get('/', checkPermission('settings.view'), (req, res, next) => controlCenterController.index(req, res, next));
router.post('/general', checkPermission('settings.manage'), (req, res, next) => controlCenterController.saveGeneral(req, res, next));
router.post('/modules', checkPermission('settings.manage'), (req, res, next) => controlCenterController.saveModules(req, res, next));
router.post('/exam', checkPermission('settings.manage'), (req, res, next) => controlCenterController.saveExamConfig(req, res, next));
router.post('/shifts', checkPermission('settings.manage'), (req, res, next) => controlCenterController.saveShifts(req, res, next));
router.post('/documents', checkPermission('settings.manage'), (req, res, next) => controlCenterController.saveDocumentsConfig(req, res, next));
router.post('/sidebar-config', checkPermission('settings.manage'), (req, res, next) => controlCenterController.saveSidebarConfig(req, res, next));
router.get('/custom-fields', checkPermission('settings.view'), (req, res, next) => controlCenterController.listCustomFields(req, res, next));
router.post('/custom-fields', checkPermission('settings.manage'), (req, res, next) => controlCenterController.createCustomField(req, res, next));
router.delete('/custom-fields/:id', checkPermission('settings.manage'), (req, res, next) => controlCenterController.deleteCustomField(req, res, next));

const institutePolicyService = require('../services/institutePolicy.service');

router.get('/policies', checkPermission('settings.view'), (req, res) => {
  const policy = institutePolicyService.getPolicy(req.tenant || {});
  const allowedMenus = institutePolicyService.getAllowedMenus(req.tenant?.instituteType);
  res.json({ success: true, policy, allowedMenus });
});

router.post('/policies', checkPermission('settings.manage'), (req, res) => {
  const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
  const policy = institutePolicyService.updatePolicy(req.tenant || {}, req.body || {}, isSuperAdmin);
  res.json({ success: true, policy });
});

module.exports = router;
