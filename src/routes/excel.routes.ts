const express = require('express');
const router = express.Router();
const _excelController_mod = require('../controllers/excel.controller');

const excelController = _excelController_mod?.default || _excelController_mod;
const { uploadExcelFile } = require('../middlewares/upload.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

// Bulk Excel Import Wizard & Template Downloads
router.get('/import', checkPermission('settings.manage'), (req, res, next) => excelController.importWizardPage(req, res, next));
router.get('/import/template', checkPermission('settings.manage'), (req, res, next) => excelController.downloadImportTemplate(req, res, next));
router.post('/import/preview', checkPermission('settings.manage'), uploadExcelFile, (req, res) => excelController.previewImport(req, res));
router.post('/import/commit', checkPermission('settings.manage'), (req, res) => excelController.commitImport(req, res));

export default router;
