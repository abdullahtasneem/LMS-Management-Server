import express, { Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import QRCode from 'qrcode';
import { db } from '../db';
import institutePolicyService, { InstituteType } from '../services/institutePolicy.service';
import phase3Service from '../services/phase3Extensions.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const _attendanceController_mod = require('../controllers/attendance.controller');
const attendanceController = _attendanceController_mod?.default || _attendanceController_mod;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _studentController_mod = require('../controllers/student.controller');
const studentController = _studentController_mod?.default || _studentController_mod;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _paymentController_mod = require('../controllers/payment.controller');
const paymentController = _paymentController_mod?.default || _paymentController_mod;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _dashboardController_mod = require('../controllers/dashboard.controller');
const dashboardController = _dashboardController_mod?.default || _dashboardController_mod;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _gradingService_mod = require('../services/gradingService');
const gradingService = _gradingService_mod?.default || _gradingService_mod;

const router = express.Router();

interface TenantReq extends Request {
  tenant?: {
    id: string;
    name?: string;
    subdomain?: string;
    type?: string;
    instituteType?: InstituteType;
  };
  user?: {
    id: string;
    role?: string;
  };
}

// 0. System Health & Tenant Info API
router.get('/health', (req: TenantReq, res: Response) => {
  res.json({
    status: 'healthy',
    service: 'RizeX Multi-Tenant EMS Express Backend',
    version: '1.0.0',
    port: process.env.PORT || 5000,
    timestamp: new Date().toISOString(),
    tenant: req.tenant
      ? {
          id: req.tenant.id,
          name: req.tenant.name,
          subdomain: req.tenant.subdomain,
          type: req.tenant.type,
        }
      : null,
  });
});

// List Active Tenants (Drizzle)
router.get('/tenants', async (_req: Request, res: Response) => {
  try {
    const result = await db.execute(
      sql`SELECT id, name, subdomain, "instituteType" AS type, status, logo, "primaryColor" FROM "tenants" LIMIT 20`
    );
    res.json({ success: true, tenants: result.rows || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ success: false, error: message });
  }
});

// 1. Attendance & Dashboard
router.post('/attendance/device-punch', (req, res, next) =>
  attendanceController.devicePunchWebhook(req, res, next)
);
router.get('/attendance/overview', (req, res, next) =>
  attendanceController.overview(req, res, next)
);
router.get('/dashboard/analytics', (req, res, next) =>
  dashboardController.getAnalyticsApi(req, res, next)
);
router.get('/students', (req, res, next) => studentController.index(req, res, next));

// 2. Payment Gateways
router.get('/payment/:gateway/initiate', (_req, res) => res.redirect('/accounts/invoices'));
router.post('/payment/:gateway/initiate', (req, res, next) =>
  paymentController.initiate(req, res, next)
);
router.all('/payment/:gateway/callback', (req, res, next) =>
  paymentController.callback(req, res, next)
);

// 3. Policies, Grading & 1-Click Class Result
router.get('/policies', (req: TenantReq, res: Response) => {
  const instituteType =
    (req.query.instituteType as InstituteType) || req.tenant?.instituteType || 'SCHOOL';
  const tenant = { ...(req.tenant || {}), instituteType };
  const policy = institutePolicyService.getPolicy(tenant);
  const allowedMenus = institutePolicyService.getAllowedMenus(instituteType);
  res.json({ success: true, policy, allowedMenus });
});

router.post('/policies', (req: TenantReq, res: Response) => {
  const isSuperAdmin = req.user?.role === 'SUPER_ADMIN' || req.body?.asSuperAdmin === true;
  const policy = institutePolicyService.updatePolicy(req.tenant || {}, req.body || {}, isSuperAdmin);
  res.json({
    success: true,
    policy,
    allowedMenus: institutePolicyService.getAllowedMenus(policy.instituteType),
  });
});

router.get('/exams/grade-scale', (req: TenantReq, res: Response) => {
  const instituteType =
    (req.query.instituteType as InstituteType) || req.tenant?.instituteType || 'SCHOOL';
  const scale = gradingService.getGradeScale(instituteType);
  res.json({ success: true, instituteType, scale });
});

router.get('/exams/class-result', async (req: TenantReq, res: Response) => {
  const instituteType =
    (req.query.instituteType as InstituteType) || req.tenant?.instituteType || 'SCHOOL';
  const className = (req.query.className as string) || 'Class 10';
  res.json({ success: true, className, instituteType, results: [] });
});

// 4. Leave Request & Active QR Gate Pass
const apiLeaveRequests = new Map<string, Record<string, unknown>>();

router.get('/gatepass/leave-requests', (_req: Request, res: Response) => {
  res.json({ success: true, requests: Array.from(apiLeaveRequests.values()) });
});

router.post('/gatepass/leave-request', async (req: TenantReq, res: Response) => {
  const { studentIdCode, reason, durationHours, assignedApproverId } = req.body || {};
  const hours = Number(durationHours);
  if (!studentIdCode || !reason || Number.isNaN(hours) || hours <= 0) {
    res.status(400).json({
      success: false,
      message: 'studentIdCode, reason, and valid durationHours are required.',
    });
    return;
  }
  const policy = institutePolicyService.getPolicy(req.tenant || {});
  const threshold = Number(policy.leaveAutoApproveHours ?? 6);
  const autoApproved = hours <= threshold;
  const id = `LR-${Date.now()}`;
  const qrPayload = JSON.stringify({
    id,
    studentIdCode,
    status: autoApproved ? 'AUTO_APPROVED' : 'PENDING_APPROVAL',
  });
  const qrCodeDataURI = autoApproved
    ? await QRCode.toDataURL(qrPayload, { width: 140, margin: 1 })
    : null;
  const record = {
    id,
    studentIdCode,
    reason,
    durationHours: hours,
    thresholdHours: threshold,
    status: autoApproved ? 'AUTO_APPROVED' : 'PENDING_APPROVAL',
    gatePassReady: autoApproved,
    assignedApproverId: autoApproved ? null : assignedApproverId || 'INSTITUTE_ADMIN',
    qrCodeDataURI,
    createdAt: new Date().toISOString(),
  };
  apiLeaveRequests.set(id, record);
  res.json({ success: true, leaveRequest: record });
});

router.post('/gatepass/leave-request/:id/approve', async (req: Request, res: Response) => {
  const record = apiLeaveRequests.get(String(req.params.id));
  if (!record) {
    res.status(404).json({ success: false, message: 'Leave request not found.' });
    return;
  }
  record.status = 'APPROVED';
  record.gatePassReady = true;
  record.approvedAt = new Date().toISOString();
  const qrPayload = JSON.stringify({
    id: record.id,
    studentIdCode: record.studentIdCode,
    status: 'APPROVED',
  });
  record.qrCodeDataURI = await QRCode.toDataURL(qrPayload, { width: 140, margin: 1 });
  apiLeaveRequests.set(String(record.id), record);
  res.json({ success: true, leaveRequest: record });
});

// 5. Phase 3 Extensions
router.post('/students/:id/custom-fields', (req: Request, res: Response) => {
  const fields = phase3Service.saveAdmissionCustomFields(String(req.params.id), req.body || {});
  res.json({ success: true, customFields: fields });
});

router.get('/students/:id/custom-fields', (req: Request, res: Response) => {
  res.json({
    success: true,
    customFields: phase3Service.getAdmissionCustomFields(String(req.params.id)),
  });
});

router.get('/students/billing-preview', (req: TenantReq, res: Response) => {
  const policy = institutePolicyService.getPolicy(req.tenant || {});
  const preview = phase3Service.calculateBillableMonths(
    req.query.admissionDate as string | undefined,
    policy.billingStartPolicy
  );
  res.json({ success: true, ...preview });
});

router.post('/hr/staff/:id/payments', (req: Request, res: Response) => {
  const { totalSalary, paidAmount, note } = req.body || {};
  const result = phase3Service.recordStaffPayment({
    staffId: String(req.params.id),
    totalSalary,
    paidAmount,
    note,
  });
  res.json({ success: true, ...result });
});

router.get('/hr/staff/:id/payments', (req: Request, res: Response) => {
  res.json({
    success: true,
    history: phase3Service.getStaffPaymentHistory(String(req.params.id)),
  });
});

router.get('/profile/me', (req: TenantReq, res: Response) => {
  const userId = req.user?.id || 'me';
  res.json({ success: true, profile: phase3Service.getFullProfile(userId, req.user || {}) });
});

router.put('/profile/me', (req: TenantReq, res: Response) => {
  const userId = req.user?.id || 'me';
  res.json({ success: true, profile: phase3Service.updateOwnProfile(userId, req.body || {}) });
});

export default router;
