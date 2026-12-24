import express, { Request, Response, NextFunction } from 'express';
import apiRoutes from './api.routes';
import controlCenterRoutes from './controlCenter.routes';
import gatepassRoutes from './gatepass.routes';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const dashboardRoutes = require('./dashboard.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const academicRoutes = require('./academic.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const examRoutes = require('./exam.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const authRoutes = require('./auth.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const superadminRoutes = require('./superadmin.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const studentRoutes = require('./student.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const attendanceRoutes = require('./attendance.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const hifzRoutes = require('./hifz.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const accountRoutes = require('./account.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const paymentRoutes = require('./payment.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const lmsRoutes = require('./lms.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const cmsAdminRoutes = require('./cmsAdmin.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const documentSettingsRoutes = require('./documentSettings.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const receiptSettingsRoutes = require('./receiptSettings.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const idCardRoutes = require('./idCard.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const permissionRoutes = require('./permission.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { requireModuleToggle } = require('../middlewares/attachTenantConfig');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const staffUserRoutes = require('./staffUser.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const hrRoutes = require('./hr.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const publicWebsiteRoutes = require('./publicWebsite.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const portalRoutes = require('./portal.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const verificationRoutes = require('./verification.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const notificationRoutes = require('./notification.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const excelRoutes = require('./excel.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const noticeRoutes = require('./notice.routes');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const liveClassController = require('../controllers/liveClass.controller');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { authorizeRoles } = require('../middlewares/rbac.middleware');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const gatePassController = require('../controllers/gatepass.controller');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const superAdminController = require('../controllers/superadmin.controller');

const router = express.Router();

// 1. REST API Endpoints
router.use('/api/notifications', notificationRoutes);
router.use('/api/v1/notifications', notificationRoutes);
router.get('/api/student/live-classes', authorizeRoles('STUDENT', 'SUPER_ADMIN'), (req, res) =>
  liveClassController.getStudentLiveClasses(req, res)
);
router.get('/api/v1/student/live-classes', authorizeRoles('STUDENT', 'SUPER_ADMIN'), (req, res) =>
  liveClassController.getStudentLiveClasses(req, res)
);
router.use('/api/v1', apiRoutes);

router.get(
  '/classroom/live/:session_id',
  authorizeRoles('TEACHER', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'STUDENT', 'SUPER_ADMIN'),
  (req: Request, res: Response, next: NextFunction) => liveClassController.joinClassroom(req, res, next)
);

// 2. Public Credential & Payment Verification
router.use('/verify', verificationRoutes);
router.get('/verify/gatepass/:id', (req: Request, res: Response, next: NextFunction) =>
  gatePassController.verifyPublic(req, res, next)
);

// 3. Public Payment Portal & Institute Website
router.use('/payment', paymentRoutes);
router.use('/site', publicWebsiteRoutes);

// 4. Authentication Routes
router.get('/login', (req: Request, res: Response) =>
  res.redirect('/auth/login' + (req.url.includes('?') ? '?' + req.url.split('?')[1] : ''))
);
router.post('/login', (req: Request, res: Response, next: NextFunction) => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const authController = require('../controllers/auth.controller');
  return authController.login(req, res, next);
});
router.use('/auth', authRoutes);

// 5. Super Admin Portal Router
router.all('/super-admin', authorizeRoles('SUPER_ADMIN'));
router.all('/super-admin/*', authorizeRoles('SUPER_ADMIN'));
router.get('/super-admin', (req: Request, res: Response, next: NextFunction) =>
  superAdminController.index(req, res, next)
);
router.use('/super-admin', superadminRoutes);

router.get('/api/super-admin/revenue', authorizeRoles('SUPER_ADMIN'), (req, res, next) =>
  superAdminController.getRevenueStatsJson(req, res, next)
);
router.get('/api/superadmin/revenue', authorizeRoles('SUPER_ADMIN'), (req, res, next) =>
  superAdminController.getRevenueStatsJson(req, res, next)
);
router.get('/api/super-admin/tenants', authorizeRoles('SUPER_ADMIN'), (req, res, next) =>
  superAdminController.getTenantsPaginated(req, res, next)
);
router.post(
  '/api/super-admin/tenants/:tenantId/reset-password',
  authorizeRoles('SUPER_ADMIN'),
  (req, res, next) => superAdminController.resetAdminPassword(req, res, next)
);

router.all('/superadmin', authorizeRoles('SUPER_ADMIN'));
router.all('/superadmin/*', authorizeRoles('SUPER_ADMIN'));
router.use('/superadmin', superadminRoutes);

// 6. Tenant Core Feature Routes
router.use('/admin/students', studentRoutes);
router.get('/students', (req: Request, res: Response) => {
  const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  return res.redirect('/admin/students' + qs);
});
router.use('/students', studentRoutes);
router.use('/admin/attendance', attendanceRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/hifz', requireModuleToggle('enableHifzTracker', 'Hifz Tracker'), hifzRoutes);
router.use('/academic', academicRoutes);
router.use('/admin/exams', examRoutes);
router.use('/examinations', examRoutes);
router.use('/exams', examRoutes);
router.get('/admin/fees/collect', (_req: Request, res: Response) => res.redirect('/admin/accounts/collect-fee'));
router.get('/fees/collect', (_req: Request, res: Response) => res.redirect('/admin/accounts/collect-fee'));
router.use('/api/admin/accounts', accountRoutes);
router.use('/admin/accounts', accountRoutes);
router.use('/accounts', accountRoutes);
router.use('/admin/excel', excelRoutes);
router.use('/excel', excelRoutes);
router.use('/admin/notices', noticeRoutes);
router.use('/notices', noticeRoutes);

// Held Features (Phase 1)
const featureOnHold = (name: string) => (_req: Request, res: Response) =>
  res.status(503).json({ success: false, message: `${name} is currently on hold.` });
router.use('/settings/communication', featureOnHold('SMS & Communication System'));
router.use('/communication', featureOnHold('SMS & Communication System'));
router.use('/ai-generator', featureOnHold('AI Lesson / Question Generator'));

// 7. Value-Added & Settings Features
router.use('/lms', requireModuleToggle('enableMiniLms', 'Mini LMS'), lmsRoutes);
router.use('/gatepass', requireModuleToggle('enableOtpGatePass', 'OTP Gate Pass'), gatepassRoutes);
router.use('/settings/cms', cmsAdminRoutes);
router.use('/admin/documents', documentSettingsRoutes);
router.use('/settings/document', documentSettingsRoutes);
router.get('/settings/documents', (_req: Request, res: Response) => res.redirect(301, '/admin/documents'));
router.get('/settings/print', (_req: Request, res: Response) => res.redirect(301, '/admin/documents'));
router.use('/admin/id-cards', idCardRoutes);
router.use('/id-cards', idCardRoutes);
router.use('/settings/receipt', receiptSettingsRoutes);
router.get('/settings/receipts', (_req: Request, res: Response) =>
  res.redirect(301, '/admin/documents?tab=receipts')
);
router.use('/admin/settings', controlCenterRoutes);
router.use('/settings/permissions', permissionRoutes);
router.use('/settings/permission', (_req: Request, res: Response) => res.redirect('/settings/permissions'));

router.use('/admin/hr', hrRoutes);
router.use('/hr', hrRoutes);

router.use('/admin/staff-users', staffUserRoutes);
router.use('/admin/staff', (_req: Request, res: Response) => res.redirect('/admin/hr/staff'));
router.use('/settings/staff-users', staffUserRoutes);
router.use('/settings/staff', (_req: Request, res: Response) => res.redirect('/admin/hr/staff'));

// 8. Portals & Root
router.use('/', portalRoutes);
router.use('/', dashboardRoutes);

export default router;
