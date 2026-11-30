/**
 * Money Receipt Settings & Print Routes
 */

const express = require('express');
const router = express.Router();
const receiptSettingsController = require('../controllers/receiptSettings.controller');
const { checkPermission } = require('../middlewares/permission.middleware');

router.use(checkPermission('settings.manage'));

router.get('/', (req, res, next) => receiptSettingsController.index(req, res, next));
router.post('/', (req, res, next) => receiptSettingsController.save(req, res, next));
router.post('/reset', (req, res, next) => receiptSettingsController.reset(req, res, next));
router.get('/preview', (req, res, next) => receiptSettingsController.preview(req, res, next));

module.exports = router;
