const express = require('express');
const router = express.Router();
const _communicationController_mod = require('../controllers/communication.controller');

const communicationController = _communicationController_mod?.default || _communicationController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

router.use(authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF'));
router.use((req, res, next) => {
  if (req.user && req.user.role !== 'SUPER_ADMIN' && req.user.tenantId && req.tenant && req.tenant.id !== req.user.tenantId) {
    return res.status(403).render('errors/403', {
      layout: false,
      title: 'Access Denied',
      message: 'Cross-tenant communication settings access is strictly prohibited.',
      userRole: req.user.role,
    });
  }
  return next();
});

// Main settings console
router.get('/', checkPermission('sms.manage', 'communication.view', 'settings.manage'), (req, res, next) => communicationController.index(req, res, next));

// Save configurations
router.get('/sms', (req, res) => res.redirect('/settings/communication'));
router.post('/sms', checkPermission('sms.manage', 'settings.manage'), (req, res, next) => communicationController.saveSmsConfig(req, res, next));
router.get('/whatsapp', (req, res) => res.redirect('/settings/communication'));
router.post('/whatsapp', checkPermission('sms.manage', 'settings.manage'), (req, res, next) => communicationController.saveWhatsAppConfig(req, res, next));
router.get('/n8n', (req, res) => res.redirect('/settings/communication'));
router.post('/n8n', checkPermission('sms.manage', 'settings.manage'), (req, res, next) => communicationController.saveN8nConfig(req, res, next));
router.get('/templates', (req, res) => res.redirect('/settings/communication'));
router.post('/templates', checkPermission('sms.manage', 'settings.manage'), (req, res, next) => communicationController.saveTemplate(req, res, next));

// Interactive dispatchers
router.get('/test-sms', (req, res) => res.redirect('/settings/communication'));
router.post('/test-sms', checkPermission('sms.manage', 'communication.send'), (req, res, next) => communicationController.testSms(req, res, next));
router.get('/test-whatsapp', (req, res) => res.redirect('/settings/communication'));
router.post('/test-whatsapp', checkPermission('sms.manage', 'communication.send'), (req, res, next) => communicationController.testWhatsApp(req, res, next));
router.get('/test-n8n', (req, res) => res.redirect('/settings/communication'));
router.post('/test-n8n', checkPermission('sms.manage', 'communication.send'), (req, res, next) => communicationController.testN8n(req, res, next));
router.get('/run-cron-defaulters', (req, res) => res.redirect('/settings/communication'));
router.post('/run-cron-defaulters', checkPermission('sms.manage', 'communication.send'), (req, res, next) => communicationController.runCronDefaulters(req, res, next));

export default router;
