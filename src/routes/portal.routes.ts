/**
 * Role-Specific Portal Routes
 * Strictly protected by RBAC middleware guards
 * 1. /admin/*    -> Institute Admin Portal (INSTITUTE_ADMIN, SUPER_ADMIN)
 * 2. /teacher/*  -> Teacher Portal (TEACHER, SUPER_ADMIN)
 * 3. /student/*  -> Student Portal (STUDENT, SUPER_ADMIN)
 * 4. /guardian/* -> Guardian Portal (PARENT, GUARDIAN, SUPER_ADMIN)
 */

const express = require('express');
const router = express.Router();
const _rolePortalController_mod = require('../controllers/rolePortal.controller');

const rolePortalController = _rolePortalController_mod?.default || _rolePortalController_mod;
const _liveClassController_mod = require('../controllers/liveClass.controller');

const liveClassController = _liveClassController_mod?.default || _liveClassController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');

// ==========================================
// 1. INSTITUTE ADMIN PORTAL (/admin & /admin/*)
// ==========================================
const adminGuard = authorizeRoles('INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'ACCOUNTANT', 'LIBRARIAN', 'STAFF', 'SUPER_ADMIN');
router.all('/admin', adminGuard);
router.all('/admin/*', adminGuard);

router.get('/admin', (req, res, next) => rolePortalController.adminDashboard(req, res, next));
router.get('/admin/dashboard', (req, res, next) => rolePortalController.adminDashboard(req, res, next));
router.get('/admin/stats', (req, res, next) => rolePortalController.adminStats(req, res, next));

// ==========================================
// 2. TEACHER PORTAL (/teacher & /teacher/*)
// ==========================================
// Live Online Classroom Management (accessible to Teachers and Institute Admins)
const liveEducatorGuard = authorizeRoles('TEACHER', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'SUPER_ADMIN');
router.get('/teacher/lms/live-classes', liveEducatorGuard, (req, res, next) => liveClassController.managePage(req, res, next));
router.post('/teacher/lms/live-classes', liveEducatorGuard, (req, res, next) => liveClassController.createAndStart(req, res, next));
router.post('/teacher/lms/live-classes/:id/start', liveEducatorGuard, (req, res, next) => liveClassController.goLive(req, res, next));
router.post('/teacher/lms/live-classes/:id/end', liveEducatorGuard, (req, res, next) => liveClassController.endSession(req, res, next));
router.get('/teacher/lms/live-classes/:id/attendees', liveEducatorGuard, (req, res, next) => liveClassController.attendees(req, res, next));

// Admin LMS Live Classes alias
const adminLiveGuard = authorizeRoles('INSTITUTE_ADMIN', 'CO_ADMIN', 'SUPER_ADMIN');
router.get('/admin/lms/live-classes', adminLiveGuard, (req, res, next) => liveClassController.managePage(req, res, next));
router.post('/admin/lms/live-classes', adminLiveGuard, (req, res, next) => liveClassController.createAndStart(req, res, next));
router.post('/admin/lms/live-classes/:id/start', adminLiveGuard, (req, res, next) => liveClassController.goLive(req, res, next));
router.post('/admin/lms/live-classes/:id/end', adminLiveGuard, (req, res, next) => liveClassController.endSession(req, res, next));
router.get('/admin/lms/live-classes/:id/attendees', adminLiveGuard, (req, res, next) => liveClassController.attendees(req, res, next));

const teacherGuard = authorizeRoles('TEACHER', 'SUPER_ADMIN');
router.all('/teacher', teacherGuard);
router.all('/teacher/*', teacherGuard);

router.get('/teacher', (req, res, next) => rolePortalController.teacherDashboard(req, res, next));
router.get('/teacher/dashboard', (req, res, next) => rolePortalController.teacherDashboard(req, res, next));
router.get('/teacher/classes', (req, res, next) => rolePortalController.teacherClasses(req, res, next));
router.get('/teacher/attendance', (req, res, next) => rolePortalController.teacherAttendance(req, res, next));
router.get('/teacher/marks', (req, res, next) => rolePortalController.teacherMarks(req, res, next));
router.get('/teacher/lms', (req, res, next) => rolePortalController.teacherLms(req, res, next));

// ==========================================
// 3. STUDENT PORTAL (/student & /student/*)
// ==========================================
const studentGuard = authorizeRoles('STUDENT', 'SUPER_ADMIN');
router.all('/student', studentGuard);
router.all('/student/*', studentGuard);

router.get('/student', (req, res, next) => rolePortalController.studentDashboard(req, res, next));
router.get('/student/portal', (req, res, next) => rolePortalController.studentDashboard(req, res, next));
router.get('/student/dashboard', (req, res, next) => rolePortalController.studentDashboard(req, res, next));
router.get('/student/routine', (req, res, next) => rolePortalController.studentRoutine(req, res, next));
router.get('/student/results', (req, res, next) => rolePortalController.studentResults(req, res, next));
router.get('/student/fees', (req, res, next) => rolePortalController.studentFees(req, res, next));
router.get('/student/lms', (req, res, next) => rolePortalController.studentLms(req, res, next));

// ==========================================
// 4. GUARDIAN / PARENT PORTAL (/guardian & /guardian/*)
// ==========================================
const guardianGuard = authorizeRoles('PARENT', 'GUARDIAN', 'SUPER_ADMIN');
router.all('/guardian', guardianGuard);
router.all('/guardian/*', guardianGuard);
router.all('/parent', guardianGuard);
router.all('/parent/*', guardianGuard);

router.get('/guardian', (req, res, next) => rolePortalController.guardianDashboard(req, res, next));
router.get('/guardian/portal', (req, res, next) => rolePortalController.guardianDashboard(req, res, next));
router.get('/guardian/dashboard', (req, res, next) => rolePortalController.guardianDashboard(req, res, next));
router.get('/guardian/attendance', (req, res, next) => rolePortalController.guardianAttendance(req, res, next));
router.get('/guardian/fees', (req, res, next) => rolePortalController.guardianFees(req, res, next));
router.get('/guardian/results', (req, res, next) => rolePortalController.guardianResults(req, res, next));
router.get('/guardian/gatepass', (req, res, next) => rolePortalController.guardianGatepass(req, res, next));

// Backward compatibility aliases for /parent/*
router.get('/parent', (req, res) => res.redirect('/guardian'));
router.get('/parent/portal', (req, res, next) => rolePortalController.guardianDashboard(req, res, next));
router.get('/parent/dashboard', (req, res, next) => rolePortalController.guardianDashboard(req, res, next));

export default router;
