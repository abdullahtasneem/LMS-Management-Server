const express = require('express');
const router = express.Router();
const communicationController = require('../controllers/communication.controller');
const { checkPermission } = require('../middlewares/permission.middleware');

// Main settings console
router.get('/', checkPermission('communication.view'), (req, res, next) => communicationController.index(req, res, next));

// Save configurations
router.get('/sms', (req, res) => res.redirect('/settings/communication'));
router.post('/sms', checkPermission('settings.manage'), (req, res, next) => communicationController.saveSmsConfig(req, res, next));
router.get('/whatsapp', (req, res) => res.redirect('/settings/communication'));
router.post('/whatsapp', checkPermission('settings.manage'), (req, res, next) => communicationController.saveWhatsAppConfig(req, res, next));
router.get('/n8n', (req, res) => res.redirect('/settings/communication'));
router.post('/n8n', checkPermission('settings.manage'), (req, res, next) => communicationController.saveN8nConfig(req, res, next));
router.get('/templates', (req, res) => res.redirect('/settings/communication'));
router.post('/templates', checkPermission('settings.manage'), (req, res, next) => communicationController.saveTemplate(req, res, next));

// Interactive dispatchers
router.get('/test-sms', (req, res) => res.redirect('/settings/communication'));
router.post('/test-sms', checkPermission('communication.send'), (req, res, next) => communicationController.testSms(req, res, next));
router.get('/test-whatsapp', (req, res) => res.redirect('/settings/communication'));
router.post('/test-whatsapp', checkPermission('communication.send'), (req, res, next) => communicationController.testWhatsApp(req, res, next));
router.get('/test-n8n', (req, res) => res.redirect('/settings/communication'));
router.post('/test-n8n', checkPermission('communication.send'), (req, res, next) => communicationController.testN8n(req, res, next));
router.get('/run-cron-defaulters', (req, res) => res.redirect('/settings/communication'));
router.post('/run-cron-defaulters', checkPermission('communication.send'), (req, res, next) => communicationController.runCronDefaulters(req, res, next));

module.exports = router;
