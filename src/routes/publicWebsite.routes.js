/**
 * Public-Facing Institute Website Routes (CMS)
 * Accessible by students, parents, and visitors via subdomain or /site
 */

const express = require('express');
const router = express.Router();
const cmsController = require('../controllers/cms.controller');
const admissionController = require('../controllers/admission.controller');

router.get('/', cmsController.publicHome);
router.get('/notices', cmsController.publicNotices);
router.get('/notices/:id', cmsController.publicNoticeDetail);
router.get('/teachers', cmsController.publicTeachers);
router.get('/gallery', cmsController.publicGallery);
router.get('/admission', (req, res, next) => admissionController.publicApplyPage(req, res, next));
router.post('/admission', (req, res) => res.redirect(307, '/admission/apply'));
router.get('/results', cmsController.publicResults);
router.get('/results/search', cmsController.searchPublicResults);
router.post('/results/search', cmsController.searchPublicResults);

module.exports = router;
