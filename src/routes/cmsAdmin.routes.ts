/**
 * Admin CMS Management Routes
 * Accessible by SUPER_ADMIN, INSTITUTE_ADMIN, and permitted staff (strictly tenant-scoped).
 */

const express = require('express');
const router = express.Router();
const __cmsCtrl_mod = require('../controllers/cms.controller');

const _cmsCtrl = __cmsCtrl_mod?.default || __cmsCtrl_mod;
const cmsController = _cmsCtrl.default || _cmsCtrl;
const { requireCmsAccess } = require('../middlewares/cmsAccess.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

router.use(requireCmsAccess);

router.get('/', cmsController.adminIndex);
router.get('/config', (req, res) => res.redirect(req.baseUrl || '/settings/cms'));
router.post('/config', checkPermission('public_website.manage', 'public_website.edit', 'cms.manage', 'website.manage', 'can_manage_website', 'can_manage_cms', 'settings.manage'), cmsController.updateConfig);
router.get('/notices', (req, res) => res.redirect(req.baseUrl || '/settings/cms'));
router.post('/notices', checkPermission('cms.manage', 'public_website.manage', 'website.manage', 'can_manage_cms', 'can_manage_website', 'settings.manage'), cmsController.createNotice);
router.get('/notices/:id/delete', checkPermission('cms.manage', 'public_website.manage', 'website.manage', 'can_manage_cms', 'can_manage_website', 'settings.manage'), cmsController.deleteNotice);
router.post('/notices/:id/delete', checkPermission('cms.manage', 'public_website.manage', 'website.manage', 'can_manage_cms', 'can_manage_website', 'settings.manage'), cmsController.deleteNotice);
router.get('/gallery', (req, res) => res.redirect(req.baseUrl || '/settings/cms'));
router.post('/gallery', checkPermission('cms.manage', 'public_website.manage', 'website.manage', 'can_manage_cms', 'can_manage_website', 'settings.manage'), cmsController.createGallery);
router.get('/gallery/:id/delete', checkPermission('cms.manage', 'public_website.manage', 'website.manage', 'can_manage_cms', 'can_manage_website', 'settings.manage'), cmsController.deleteGallery);
router.post('/gallery/:id/delete', checkPermission('cms.manage', 'public_website.manage', 'website.manage', 'can_manage_cms', 'can_manage_website', 'settings.manage'), cmsController.deleteGallery);

export default router;
