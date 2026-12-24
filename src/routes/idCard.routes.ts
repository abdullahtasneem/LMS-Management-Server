/**
 * Multi-Template Brand-Customizable ID Card Studio & Bulk Print Routes (Step 29)
 */

const express = require('express');
const router = express.Router();
const _idCardController_mod = require('../controllers/idCard.controller');

const idCardController = _idCardController_mod?.default || _idCardController_mod;
const { checkPermission } = require('../middlewares/permission.middleware');

router.use(checkPermission('settings.manage'));

// Redirect old standalone ID Card Studio route (301) to unified Documents & ID Card Center
router.get('/', (req, res) => {
  return res.redirect(301, '/admin/documents?tab=id-cards');
});

// Save / Update / Reset Tenant IdCardConfig
router.post('/config', (req, res, next) => idCardController.saveConfig(req, res, next));
router.put('/config', (req, res, next) => idCardController.saveConfig(req, res, next));
router.post('/config/reset', (req, res, next) => idCardController.resetConfig(req, res, next));

// Live Preview Fragment Endpoint
router.get('/preview', (req, res, next) => idCardController.preview(req, res, next));
router.post('/preview', (req, res, next) => idCardController.preview(req, res, next));

// A4 Bulk Print Sheet Generator
router.get('/bulk-print', (req, res, next) => idCardController.bulkPrint(req, res, next));
router.post('/bulk-print', (req, res, next) => idCardController.bulkPrint(req, res, next));

// Single Student / Staff Standard ID Card Print
router.get('/student/:id', (req, res, next) => idCardController.printStudent(req, res, next));
router.get('/staff/:id', (req, res, next) => idCardController.printStaff(req, res, next));

export default router;
