/**
 * Admin CMS Management Routes
 */

const express = require('express');
const router = express.Router();
const cmsController = require('../controllers/cms.controller');

router.get('/', cmsController.adminIndex);
router.get('/config', (req, res) => res.redirect('/settings/cms'));
router.post('/config', cmsController.updateConfig);
router.get('/notices', (req, res) => res.redirect('/settings/cms'));
router.post('/notices', cmsController.createNotice);
router.get('/notices/:id/delete', cmsController.deleteNotice);
router.post('/notices/:id/delete', cmsController.deleteNotice);
router.get('/gallery', (req, res) => res.redirect('/settings/cms'));
router.post('/gallery', cmsController.createGallery);
router.get('/gallery/:id/delete', cmsController.deleteGallery);
router.post('/gallery/:id/delete', cmsController.deleteGallery);

module.exports = router;
