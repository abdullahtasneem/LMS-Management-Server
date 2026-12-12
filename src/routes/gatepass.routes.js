/**
 * Digital OTP Gate Pass Routes
 */

const express = require('express');
const router = express.Router();
const gatePassController = require('../controllers/gatepass.controller');

router.get('/', gatePassController.index);
router.get('/student-lookup', gatePassController.lookupStudent);
router.get('/request-otp', (req, res) => res.redirect('/gatepass'));
router.post('/request-otp', gatePassController.requestOtp);
router.get('/verify-otp', (req, res) => res.redirect('/gatepass'));
router.post('/verify-otp', gatePassController.verifyOtp);
router.get('/:id/slip', gatePassController.slip);

const institutePolicyService = require('../services/institutePolicy.service');
const leaveRequests = new Map();

router.post('/leave-request', (req, res) => {
  const { studentIdCode, reason, durationHours, assignedApproverId } = req.body || {};
  const hours = Number(durationHours);
  if (!studentIdCode || !reason || Number.isNaN(hours) || hours <= 0) {
    return res.status(400).json({ success: false, message: 'studentIdCode, reason, and valid durationHours are required.' });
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

router.post('/leave-request/:id/approve', (req, res) => {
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
