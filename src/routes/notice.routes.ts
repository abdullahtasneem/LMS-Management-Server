const express = require('express');
const router = express.Router();
const _noticeController_mod = require('../controllers/notice.controller');

const noticeController = _noticeController_mod?.default || _noticeController_mod;
const { checkPermission } = require('../middlewares/permission.middleware');

// Letterhead Settings (MUST come before /:id routes)
router.get('/letterhead', checkPermission('settings.manage'), (req, res, next) => noticeController.letterheadPage(req, res, next));
router.post('/letterhead', checkPermission('settings.manage'), (req, res, next) => noticeController.saveLetterhead(req, res, next));
router.post('/letterhead/reset', checkPermission('settings.manage'), (req, res, next) => noticeController.resetLetterhead(req, res, next));

// Notice Print View (Tenant-scoped)
router.get('/:id/print', (req, res, next) => noticeController.printNotice(req, res, next));

// Admin Notice Composer & Management
router.get('/', checkPermission('settings.manage'), (req, res, next) => noticeController.index(req, res, next));
router.post('/', checkPermission('settings.manage'), (req, res, next) => noticeController.store(req, res, next));
router.post('/:id/delete', checkPermission('settings.manage'), (req, res, next) => noticeController.destroy(req, res, next));

export default router;
