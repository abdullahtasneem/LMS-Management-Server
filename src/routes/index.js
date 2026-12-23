/**
 * Main Application Router
 * Central hub mounting all tenant and superadmin feature routes
 */

const express = require('express');
const router = express.Router();

const dashboardRoutes = require('./dashboard.routes');
const academicRoutes = require('./academic.routes');
const examRoutes = require('./exam.routes');
const authRoutes = require('./auth.routes');
const superadminRoutes = require('./superadmin.routes');
const studentRoutes = require('./student.routes');
const attendanceRoutes = require('./attendance.routes');
const hifzRoutes = require('./hifz.routes');
const accountRoutes = require('./account.routes');
const paymentRoutes = require('./payment.routes');
const communicationRoutes = require('./communication.routes');
const aiGeneratorRoutes = require('./aiGenerator.routes');
const lmsRoutes = require('./lms.routes');
const gatepassRoutes = require('./gatepass.routes');
const cmsAdminRoutes = require('./cmsAdmin.routes');
const documentSettingsRoutes = require('./documentSettings.routes');
const receiptSettingsRoutes = require('./receiptSettings.routes');
const idCardRoutes = require('./idCard.routes');
const permissionRoutes = require('./permission.routes');
const controlCenterRoutes = require('./controlCenter.routes');
const { requireModuleToggle } = require('../middlewares/attachTenantConfig');
const attendanceController = require('../controllers/attendance.controller');
// NOTE: featureOnHold stub removed — all modules now gated via featureFlags + TenantConfig toggles
const staffUserRoutes = require('./staffUser.routes');
const hrRoutes = require('./hr.routes');
const publicWebsiteRoutes = require('./publicWebsite.routes');
const portalRoutes = require('./portal.routes');
const apiRoutes = require('./api.routes');
const verificationRoutes = require('./verification.routes');
const notificationRoutes = require('./notification.routes');
const excelRoutes = require('./excel.routes');
const noticeRoutes = require('./notice.routes');
const routineRoutes = require('./routine.routes');
const syllabusRoutes = require('./syllabus.routes');
const admissionRoutes = require('./admission.routes');
const liveClassController = require('../controllers/liveClass.controller');
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { guardianLockdownMiddleware } = require('../middlewares/guardianLockdown.middleware');
const studentController = require('../controllers/student.controller');
const feeController = require('../controllers/fee.controller');
const gatePassController = require('../controllers/gatepass.controller');

// 1. REST API Webhooks & Endpoints (Pre-session/Auth friendly for devices & payment gateways)
router.post('/api/language', (req, res) => {
  const raw = (req.body && (req.body.lang || req.body.locale)) || req.query.lang;
  const lang = raw === 'en' ? 'en' : 'bn';
  res.cookie('rizex_locale', lang, { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: false, sameSite: 'lax' });
  res.cookie('rizex_lang', lang, { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: false, sameSite: 'lax' });
  if (req.session) {
    req.session.locale = lang;
    if (req.session.user) req.session.user.preferredLanguage = lang;
  }
  return res.json({ success: true, lang });
});
router.use('/api/notifications', notificationRoutes);
router.use('/api/v1/notifications', notificationRoutes);
router.use(guardianLockdownMiddleware);
router.get(
  '/api/student/live-classes',
  authorizeRoles('STUDENT', 'SUPER_ADMIN'),
  (req, res) => liveClassController.getStudentLiveClasses(req, res)
);
router.get(
  '/api/v1/student/live-classes',
  authorizeRoles('STUDENT', 'SUPER_ADMIN'),
  (req, res) => liveClassController.getStudentLiveClasses(req, res)
);
router.use('/api/v1', apiRoutes);

const { createRateLimiter } = require('../middlewares/rateLimit.middleware');
const verifyRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 60, keyPrefix: 'verify' });
const webhookRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 120, keyPrefix: 'webhook' });

router.use('/api/biometric', webhookRateLimiter);
router.use('/api/v1/attendance/device-punch', webhookRateLimiter);

// ZKTeco ADMS / iClock Root-Level Endpoints (native sync, no auth middleware)
// Devices POST to /iclock/cdata?SN=<serial> with ATTLOG lines
router.all('/iclock/cdata', webhookRateLimiter, (req, res, next) => attendanceController.iclockCdata(req, res, next));
router.all('/iclock/getrequest', webhookRateLimiter, attendanceController.iclockGetRequest);

// Live Embedded Classroom Endpoint (Accessible to Enrolled Students, Teachers, and Admins within tenant)
router.get(
  '/classroom/live/:session_id',
  authorizeRoles('TEACHER', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'STUDENT', 'SUPER_ADMIN'),
  (req, res, next) => liveClassController.joinClassroom(req, res, next)
);

// 2. Public Credential & Payment Verification (Mobile Phone Scannable & Tamper-Proof)
router.use('/verify', verifyRateLimiter, verificationRoutes);
router.get('/verify/gatepass/:id', verifyRateLimiter, (req, res, next) => {
  return gatePassController.verifyPublic(req, res, next);
});

// 3. Public Payment Portal (Parent / Student Checkout)
router.use('/payment', paymentRoutes);

// 4. Public Institute Website (CMS)
router.use('/site', publicWebsiteRoutes);

// 5. AI Lesson / Question Generator (unhold)
router.use('/ai-generator', aiGeneratorRoutes);

// 5. Authentication Routes
router.get('/login', (req, res) => res.redirect('/auth/login' + (req.url.includes('?') ? '?' + req.url.split('?')[1] : '')));
router.post('/login', (req, res, next) => {
  const authController = require('../controllers/auth.controller');
  return authController.login(req, res, next);
});
router.use('/auth', authRoutes);

// Top-Right User Profile Hub (All Authenticated Portals)
const profileAuthGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'ACCOUNTANT', 'LIBRARIAN', 'STAFF', 'TEACHER', 'STUDENT', 'PARENT', 'GUARDIAN');
const { createUploadMiddleware } = require('../middlewares/upload.middleware');
const uploadAvatarMiddleware = createUploadMiddleware('avatar', 'avatars');
router.get('/profile', profileAuthGuard, (req, res, next) => {
  const authController = require('../controllers/auth.controller');
  return authController.renderProfile(req, res, next);
});
router.post('/profile/update', profileAuthGuard, (req, res, next) => {
  const authController = require('../controllers/auth.controller');
  return authController.updateProfile(req, res, next);
});
router.post('/profile/password', profileAuthGuard, (req, res, next) => {
  const authController = require('../controllers/auth.controller');
  return authController.updatePassword(req, res, next);
});
router.post('/profile/avatar', profileAuthGuard, uploadAvatarMiddleware, (req, res, next) => {
  const authController = require('../controllers/auth.controller');
  return authController.uploadAvatar(req, res, next);
});

// 6. Dedicated Super Admin Portal Router (/super-admin/*)
const superAdminController = require('../controllers/superadmin.controller');

router.all('/super-admin', authorizeRoles('SUPER_ADMIN'));
router.all('/super-admin/*', authorizeRoles('SUPER_ADMIN'));
router.get('/super-admin', (req, res, next) => superAdminController.index(req, res, next));
router.use('/super-admin', superadminRoutes);

// Dedicated Super Admin Revenue JSON API Endpoints
router.get('/api/super-admin/revenue', authorizeRoles('SUPER_ADMIN'), (req, res, next) => {
  return superAdminController.getRevenueStatsJson(req, res, next);
});
router.get('/api/superadmin/revenue', authorizeRoles('SUPER_ADMIN'), (req, res, next) => {
  return superAdminController.getRevenueStatsJson(req, res, next);
});

// Dedicated Super Admin Tenants & Password Reset API Endpoints (Step 26)
router.get('/api/super-admin/tenants', authorizeRoles('SUPER_ADMIN'), (req, res, next) => {
  return superAdminController.getTenantsPaginated(req, res, next);
});
router.post('/api/super-admin/tenants/:tenantId/reset-password', authorizeRoles('SUPER_ADMIN'), (req, res, next) => {
  return superAdminController.resetAdminPassword(req, res, next);
});

// Alias for /superadmin
router.all('/superadmin', authorizeRoles('SUPER_ADMIN'));
router.all('/superadmin/*', authorizeRoles('SUPER_ADMIN'));
router.use('/superadmin', superadminRoutes);

// 7. Tenant Core Feature Routes
router.use('/admin/students', studentRoutes);
router.get('/students', (req, res) => {
  const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  return res.redirect('/admin/students' + qs);
});
router.use('/students', studentRoutes);
router.use('/admin/attendance', attendanceRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/hifz', requireModuleToggle('enableHifzTracker', 'Hifz Tracker'), hifzRoutes);
router.use('/academic', academicRoutes);
router.use('/routine', routineRoutes);
router.use('/admin/routine', routineRoutes);
router.use('/syllabus', syllabusRoutes);
router.use('/admin/syllabus', syllabusRoutes);
router.use('/admission', admissionRoutes);
router.use('/admin/admissions', admissionRoutes);
router.use('/admin/exams', examRoutes);
router.use('/examinations', examRoutes);
router.use('/exams', examRoutes);
router.get('/results', (req, res) => res.redirect('/examinations/results'));
router.get('/results/marks-entry', (req, res) => res.redirect('/examinations/marks-entry'));
router.get('/results/transcript', (req, res) => res.redirect('/examinations/results/transcript'));
router.get('/results/merit-list', (req, res) => res.redirect('/examinations/merit-list'));
router.get('/results/subjects', (req, res) => res.redirect('/examinations/results/subjects'));
router.get('/admin/fees/collect', (req, res) => res.redirect('/admin/accounts/collect-fee'));
router.get('/fees/collect', (req, res) => res.redirect('/admin/accounts/collect-fee'));
router.use('/api/admin/accounts', accountRoutes);
router.use('/admin/accounts', accountRoutes);
router.use('/accounts', accountRoutes);
router.use('/admin/excel', excelRoutes);
router.use('/excel', excelRoutes);
router.use('/admin/notices', noticeRoutes);
router.use('/notices', noticeRoutes);
// 8. Value-Added Premium Features (Step 6, 17, 31 Unified Documents)
const featureOnHold = (name) => (req, res) => res.status(503).json({
  success: false,
  message: `${name} is currently on hold.`,
});
router.use('/settings/communication', communicationRoutes);
router.use('/communication', communicationRoutes);
router.use('/lms', requireModuleToggle('enableMiniLms', 'Mini LMS'), lmsRoutes);
router.use('/gatepass', requireModuleToggle('enableOtpGatePass', 'OTP Gate Pass'), gatepassRoutes);
router.use('/settings/cms', cmsAdminRoutes);
router.use('/admin/cms', cmsAdminRoutes);
router.use('/admin/website', cmsAdminRoutes);
router.use('/admin/documents', documentSettingsRoutes);
router.use('/settings/document', documentSettingsRoutes);
router.get('/settings/documents', (req, res) => res.redirect(301, '/admin/documents'));
router.get('/settings/print', (req, res) => res.redirect(301, '/admin/documents'));
router.use('/admin/id-cards', idCardRoutes);
router.use('/id-cards', idCardRoutes);
router.use('/settings/receipt', receiptSettingsRoutes);
router.get('/settings/receipts', (req, res) => res.redirect(301, '/admin/documents?tab=receipts'));
router.use('/admin/settings', controlCenterRoutes);
router.use('/settings/permissions', permissionRoutes);
router.use('/settings/permission', (req, res) => res.redirect('/settings/permissions'));

// Step 28: HR, Teaching & Non-Teaching Staff Management Module
router.use('/admin/hr', hrRoutes);
router.use('/hr', hrRoutes);

// Tiered Student Leave Approval & Escalation Workflow
const studentLeaveRoutes = require('./studentLeave.routes');
router.use('/student-leaves', studentLeaveRoutes);
router.use('/admin/student-leaves', studentLeaveRoutes);
router.use('/teacher/student-leaves', studentLeaveRoutes);
router.get('/student/leaves', (req, res) => res.redirect('/student-leaves'));
router.get('/guardian/leaves', (req, res) => res.redirect('/student-leaves'));

// Step 21: Institute Staff & Sub-Admin User Management
router.use('/admin/staff-users', staffUserRoutes);
router.use('/admin/staff', (req, res) => res.redirect('/admin/hr/staff'));
router.use('/settings/staff-users', staffUserRoutes);
router.use('/settings/staff', (req, res) => res.redirect('/admin/hr/staff'));

// 9. Role-Specific Dashboards (Teacher, Student, Parent Portals)
router.use('/', portalRoutes);

// 10. Tenant Root & Dashboards
router.use('/', dashboardRoutes);

module.exports = router;
