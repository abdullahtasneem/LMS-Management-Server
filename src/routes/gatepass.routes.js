/**
 * Digital OTP Gate Pass Routes
 */

const express = require('express');
const router = express.Router();
const gatePassController = require('../controllers/gatepass.controller');
const { authorizeRoles } = require('../middlewares/rbac.middleware');

const staffGateGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'TEACHER');

router.get('/', gatePassController.index);
router.get('/student-lookup', staffGateGuard, gatePassController.lookupStudent);
router.get('/request-otp', (req, res) => res.redirect('/gatepass'));
router.post('/request-otp', staffGateGuard, gatePassController.requestOtp);
router.get('/verify-otp', (req, res) => res.redirect('/gatepass'));
router.post('/verify-otp', staffGateGuard, gatePassController.verifyOtp);
router.get('/:id/slip', gatePassController.slip);

const institutePolicyService = require('../services/institutePolicy.service');
const { isStudentOwnedByGuardian } = require('../services/guardianScope.service');
const leaveRequests = new Map();

router.post('/leave-request', async (req, res) => {
  const { studentIdCode, reason, durationHours, assignedApproverId } = req.body || {};
  const hours = Number(durationHours);
  if (!studentIdCode || !reason || Number.isNaN(hours) || hours <= 0) {
    return res.status(400).json({ success: false, message: 'studentIdCode, reason, and valid durationHours are required.' });
  }
  if (req.user && (req.user.role === 'PARENT' || req.user.role === 'GUARDIAN')) {
    const owned = await isStudentOwnedByGuardian(req.user, studentIdCode, req.tenant?.id);
    if (!owned) {
      return res.status(403).json({ success: false, message: 'Forbidden: You can only submit requests for your own linked child.' });
    }
  }
  const policy = institutePolicyService.getPolicy(req.tenant || {});
  const threshold = Number(policy.leaveAutoApproveHours ?? 6);
  const autoApproved = hours <= threshold;
  const id = `LR-${Date.now()}`;
  const record = {
    id,
    tenantId: req.tenant?.id || 'default',
    studentIdCode,
    reason,
    durationHours: hours,
    thresholdHours: threshold,
    status: autoApproved ? 'AUTO_APPROVED' : 'PENDING_APPROVAL',
    gatePassReady: autoApproved,
    assignedApproverId: autoApproved ? null : (assignedApproverId || 'INSTITUTE_ADMIN'),
    createdAt: new Date().toISOString(),
  };
  leaveRequests.set(id, record);
  res.json({ success: true, leaveRequest: record });
});

router.post('/leave-request/:id/approve', staffGateGuard, (req, res) => {
  const record = leaveRequests.get(req.params.id);
  if (!record) {
    return res.status(404).json({ success: false, message: 'Leave request not found.' });
  }
  record.status = 'APPROVED';
  record.gatePassReady = true;
  record.approvedBy = req.user?.id || req.body?.approvedBy || 'ADMIN';
  record.approvedAt = new Date().toISOString();
  leaveRequests.set(record.id, record);
  res.json({ success: true, leaveRequest: record });
});

module.exports = router;
