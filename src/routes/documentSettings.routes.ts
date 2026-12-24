/**
 * Document Customization & ID Card Template Designer Routes
 */

const express = require('express');
const router = express.Router();
const _documentSettingsController_mod = require('../controllers/documentSettings.controller');

const documentSettingsController = _documentSettingsController_mod?.default || _documentSettingsController_mod;
const { checkPermission } = require('../middlewares/permission.middleware');

router.use(checkPermission('settings.manage'));

// Main settings console & designer
router.get('/', (req, res, next) => documentSettingsController.index(req, res, next));
router.post('/', (req, res, next) => documentSettingsController.save(req, res, next));
router.post('/save', (req, res, next) => documentSettingsController.save(req, res, next));

// Live preview & resets
router.get('/preview', (req, res, next) => documentSettingsController.preview(req, res, next));
router.post('/preview', (req, res, next) => documentSettingsController.preview(req, res, next));
router.post('/reset', (req, res, next) => documentSettingsController.reset(req, res, next));

export default router;
