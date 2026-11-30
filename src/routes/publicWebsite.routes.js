/**
 * Public-Facing Institute Website Routes (CMS)
 * Accessible by students, parents, and visitors via subdomain or /site
 */

const express = require('express');
const router = express.Router();
const cmsController = require('../controllers/cms.controller');

router.get('/', cmsController.publicHome);
router.get('/notices', cmsController.publicNotices);
router.get('/notices/:id', cmsController.publicNoticeDetail);
router.get('/teachers', cmsController.publicTeachers);
router.get('/gallery', cmsController.publicGallery);
router.get('/admission', cmsController.publicAdmission);
router.post('/admission', cmsController.submitPublicAdmission);
router.get('/results', cmsController.publicResults);
router.get('/results/search', cmsController.searchPublicResults);
router.post('/results/search', cmsController.searchPublicResults);

module.exports = router;
