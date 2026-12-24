/**
 * Mini LMS & Live Classroom Routes
 */

const express = require('express');
const router = express.Router();
const __lmsCtrl_mod = require('../controllers/lms.controller');

const _lmsCtrl = __lmsCtrl_mod?.default || __lmsCtrl_mod;
const lmsController = _lmsCtrl.default || _lmsCtrl;
const __liveClassCtrl_mod = require('../controllers/liveClass.controller');

const _liveClassCtrl = __liveClassCtrl_mod?.default || __liveClassCtrl_mod;
const liveClassController = _liveClassCtrl.default || _liveClassCtrl;
const { authorizeRoles } = require('../middlewares/rbac.middleware');

const educatorGuard = authorizeRoles('TEACHER', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'SUPER_ADMIN');

// Live Online Classroom Routes (MUST be declared before /:id parameterized routes)
router.get('/live-classes', (req, res, next) => liveClassController.managePage(req, res, next));
router.post('/live-classes', educatorGuard, (req, res, next) => liveClassController.createAndStart(req, res, next));
router.post('/live-classes/:id/start', educatorGuard, (req, res, next) => liveClassController.goLive(req, res, next));
router.post('/live-classes/:id/end', educatorGuard, (req, res, next) => liveClassController.endSession(req, res, next));
router.get('/live-classes/:id/attendees', educatorGuard, (req, res, next) => liveClassController.attendees(req, res, next));

// Standard Mini LMS Routes
router.get('/', lmsController.index);
router.get('/create', lmsController.create);
router.post('/', lmsController.store);
router.get('/:id/submit', (req, res) => res.redirect('/lms/' + req.params.id));
router.post('/:id/submit', lmsController.submitAssignment);
router.get('/:id/submissions/:submissionId/grade', (req, res) => res.redirect('/lms/' + req.params.id));
router.post('/:id/submissions/:submissionId/grade', lmsController.gradeSubmission);
router.get('/:id', lmsController.show);

export default router;
