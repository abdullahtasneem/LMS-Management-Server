const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendance.controller');
const studentController = require('../controllers/student.controller');
const paymentController = require('../controllers/payment.controller');
const dashboardController = require('../controllers/dashboard.controller');
const { prisma } = require('../config/database');
const { authorizeRoles } = require('../middlewares/rbac.middleware');

// 0. System Health & Tenant Info API (Decoupled Frontend Integration)
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'RizeX Multi-Tenant EMS Express Backend',
    version: '1.0.0',
    port: process.env.PORT || 5000,
    timestamp: new Date().toISOString(),
    tenant: req.tenant ? {
      id: req.tenant.id,
      name: req.tenant.name,
      subdomain: req.tenant.subdomain,
      type: req.tenant.type
    } : null
  });
});

// 1. Universal Biometric / RFID Device Punch Endpoint (Unauth — verified via device_serial_number / api_secret_key)
router.post('/biometric/punch', attendanceController.universalPunchWebhook);

// 2. ZKTeco ADMS / iClock Protocol Support
// GET & POST endpoints for native ZKTeco SN query and tab-separated ATTLOG sync
router.get('/iclock/cdata', (req, res, next) => attendanceController.iclockCdata(req, res, next));
router.post('/iclock/getrequest', attendanceController.iclockGetRequest);
router.post('/iclock/cdata', attendanceController.iclockGetRequest);

// List Active Tenants for Frontend Quick Switcher
router.get('/tenants', async (req, res) => {
  try {
    const tenants = await prisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        subdomain: true,
        type: true,
        status: true,
        logo: true,
        primaryColor: true
      },
      take: 20
    });
    res.json({ success: true, tenants });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 1. REST API Webhook for Biometric / RFID Device Punch Logs
router.post('/attendance/device-punch', (req, res, next) => attendanceController.devicePunchWebhook(req, res, next));
router.get('/attendance/overview', (req, res, next) => attendanceController.overview(req, res, next));

// 2. Real-Time Dashboard Analytics JSON API
router.get('/dashboard/analytics', (req, res, next) => dashboardController.getAnalyticsApi(req, res, next));

// 3. Student directory JSON API
router.get('/students', (req, res, next) => studentController.index(req, res, next));

// 4. Online Payment Gateway Webhooks & Initiate Endpoints
router.get('/payment/:gateway/initiate', (req, res) => res.redirect('/accounts/invoices'));
router.post('/payment/:gateway/initiate', (req, res, next) => paymentController.initiate(req, res, next));
router.all('/payment/:gateway/callback', (req, res, next) => paymentController.callback(req, res, next));

const phase3Service = require('../services/phase3Extensions.service');
const institutePolicyService = require('../services/institutePolicy.service');
const gradingService = require('../services/gradingService');
const QRCode = require('qrcode');

// 5. Phase 2 & 3 JSON APIs for Decoupled Next.js Frontend
router.get('/policies', (req, res) => {
  const instituteType = req.query.instituteType || req.tenant?.instituteType || 'SCHOOL';
  const tenant = { ...(req.tenant || {}), instituteType };
  const policy = institutePolicyService.getPolicy(tenant);
  const allowedMenus = institutePolicyService.getAllowedMenus(instituteType);
  res.json({ success: true, policy, allowedMenus });
});

router.post('/policies', authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN'), (req, res) => {
  const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
  const policy = institutePolicyService.updatePolicy(req.tenant || {}, req.body || {}, isSuperAdmin);
  res.json({ success: true, policy, allowedMenus: institutePolicyService.getAllowedMenus(policy.instituteType) });
});

router.get('/exams/grade-scale', (req, res) => {
  const instituteType = req.query.instituteType || req.tenant?.instituteType || 'SCHOOL';
  const scale = gradingService.getGradeScale(instituteType);
  res.json({ success: true, instituteType, scale });
});

router.get('/exams/class-result', async (req, res) => {
  const instituteType = req.query.instituteType || req.tenant?.instituteType || 'SCHOOL';
  const className = req.query.className || 'Class 10';
  try {
    const students = await prisma.student.findMany({
      where: req.tenant?.id ? { tenantId: req.tenant.id } : undefined,
      take: 25,
      select: { id: true, studentIdCode: true, firstName: true, lastName: true, rollNumber: true },
    });
    const results = students.map((st, idx) => {
      const sampleScore = 92 - (idx * 7) % 65;
      const gradeInfo = gradingService.calculateGradeFromPercentage(sampleScore, instituteType);
      return {
        studentId: st.id,
        studentIdCode: st.studentIdCode,
        name: `${st.firstName || ''} ${st.lastName || ''}`.trim() || st.studentIdCode,
        rollNumber: st.rollNumber || String(idx + 1),
        percentage: sampleScore,
        ...gradeInfo,
      };
    });
    res.json({ success: true, className, instituteType, results });
  } catch (err) {
    res.json({ success: true, className, instituteType, results: [] });
  }
});

router.get('/hr/staff', async (req, res) => {
  try {
    const staff = await prisma.staff.findMany({
      where: req.tenant?.id ? { tenantId: req.tenant.id } : undefined,
      take: 50,
      select: { id: true, firstName: true, lastName: true, designation: true, department: true, basicSalary: true },
    });
    res.json({ success: true, staff });
  } catch (err) {
    res.json({ success: true, staff: [] });
  }
});

const apiLeaveRequests = new Map();

router.get('/gatepass/leave-requests', (req, res) => {
  res.json({ success: true, requests: Array.from(apiLeaveRequests.values()) });
});

router.post('/gatepass/leave-request', async (req, res) => {
  const { studentIdCode, reason, durationHours, assignedApproverId } = req.body || {};
  const hours = Number(durationHours);
  if (!studentIdCode || !reason || Number.isNaN(hours) || hours <= 0) {
    return res.status(400).json({ success: false, message: 'studentIdCode, reason, and valid durationHours are required.' });
  }
  const policy = institutePolicyService.getPolicy(req.tenant || {});
  const threshold = Number(policy.leaveAutoApproveHours ?? 6);
  const autoApproved = hours <= threshold;
  const id = `LR-${Date.now()}`;
  const qrPayload = JSON.stringify({ id, studentIdCode, status: autoApproved ? 'AUTO_APPROVED' : 'PENDING_APPROVAL' });
  const qrCodeDataURI = autoApproved ? await QRCode.toDataURL(qrPayload, { width: 140, margin: 1 }) : null;
  const record = {
    id,
    studentIdCode,
    reason,
    durationHours: hours,
    thresholdHours: threshold,
    status: autoApproved ? 'AUTO_APPROVED' : 'PENDING_APPROVAL',
    gatePassReady: autoApproved,
    assignedApproverId: autoApproved ? null : (assignedApproverId || 'INSTITUTE_ADMIN'),
    qrCodeDataURI,
    createdAt: new Date().toISOString(),
  };
  apiLeaveRequests.set(id, record);
  res.json({ success: true, leaveRequest: record });
});

router.post('/gatepass/leave-request/:id/approve', async (req, res) => {
  const record = apiLeaveRequests.get(req.params.id);
  if (!record) return res.status(404).json({ success: false, message: 'Leave request not found.' });
  record.status = 'APPROVED';
  record.gatePassReady = true;
  record.approvedAt = new Date().toISOString();
  const qrPayload = JSON.stringify({ id: record.id, studentIdCode: record.studentIdCode, status: 'APPROVED' });
  record.qrCodeDataURI = await QRCode.toDataURL(qrPayload, { width: 140, margin: 1 });
  apiLeaveRequests.set(record.id, record);
  res.json({ success: true, leaveRequest: record });
});

router.post('/students/:id/custom-fields', (req, res) => {
  const fields = phase3Service.saveAdmissionCustomFields(req.params.id, req.body || {});
  res.json({ success: true, customFields: fields });
});

router.get('/students/:id/custom-fields', (req, res) => {
  res.json({ success: true, customFields: phase3Service.getAdmissionCustomFields(req.params.id) });
});

router.get('/students/billing-preview', (req, res) => {
  const policy = institutePolicyService.getPolicy(req.tenant || {});
  const preview = phase3Service.calculateBillableMonths(req.query.admissionDate, policy.billingStartPolicy);
  res.json({ success: true, ...preview });
});

router.post('/hr/staff/:id/payments', (req, res) => {
  const { totalSalary, paidAmount, note } = req.body || {};
  const result = phase3Service.recordStaffPayment({
    staffId: req.params.id,
    totalSalary,
    paidAmount,
    note,
  });
  res.json({ success: true, ...result });
});

router.get('/hr/staff/:id/payments', (req, res) => {
  res.json({ success: true, history: phase3Service.getStaffPaymentHistory(req.params.id) });
});

router.get('/profile/me', (req, res) => {
  const userId = req.user?.id || 'me';
  res.json({ success: true, profile: phase3Service.getFullProfile(userId, req.user || {}) });
});

router.put('/profile/me', (req, res) => {
  const userId = req.user?.id || 'me';
  res.json({ success: true, profile: phase3Service.updateOwnProfile(userId, req.body || {}) });
});

module.exports = router;
