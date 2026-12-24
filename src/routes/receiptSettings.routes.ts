/**
 * Money Receipt Settings & Print Routes
 */

const express = require('express');
const router = express.Router();
const _receiptSettingsController_mod = require('../controllers/receiptSettings.controller');

const receiptSettingsController = _receiptSettingsController_mod?.default || _receiptSettingsController_mod;
const { checkPermission } = require('../middlewares/permission.middleware');

router.use(checkPermission('settings.manage'));

router.get('/', (req, res, next) => receiptSettingsController.index(req, res, next));
router.post('/', (req, res, next) => receiptSettingsController.save(req, res, next));
router.post('/reset', (req, res, next) => receiptSettingsController.reset(req, res, next));
router.get('/preview', (req, res, next) => receiptSettingsController.preview(req, res, next));

export default router;
