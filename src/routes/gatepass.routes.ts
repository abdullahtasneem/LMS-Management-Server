import express, { Request, Response } from 'express';
import institutePolicyService from '../services/institutePolicy.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const __gatePassCtrl_mod = require('../controllers/gatepass.controller');
const _gatePassCtrl = __gatePassCtrl_mod?.default || __gatePassCtrl_mod;
const gatePassController = _gatePassCtrl.default || _gatePassCtrl;

const router = express.Router();
const leaveRequests = new Map<string, Record<string, unknown>>();

interface TenantReq extends Request {
  tenant?: { id?: string };
  user?: { id?: string };
}

router.get('/', gatePassController.index);
router.get('/student-lookup', gatePassController.lookupStudent);
router.get('/request-otp', (_req: Request, res: Response) => res.redirect('/gatepass'));
router.post('/request-otp', gatePassController.requestOtp);
router.get('/verify-otp', (_req: Request, res: Response) => res.redirect('/gatepass'));
router.post('/verify-otp', gatePassController.verifyOtp);
router.get('/:id/slip', gatePassController.slip);

router.post('/leave-request', (req: TenantReq, res: Response) => {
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
  const record = {
    id,
    tenantId: req.tenant?.id || 'default',
    studentIdCode,
    reason,
    durationHours: hours,
    thresholdHours: threshold,
    status: autoApproved ? 'AUTO_APPROVED' : 'PENDING_APPROVAL',
    gatePassReady: autoApproved,
    assignedApproverId: autoApproved ? null : assignedApproverId || 'INSTITUTE_ADMIN',
    createdAt: new Date().toISOString(),
  };
  leaveRequests.set(id, record);
  res.json({ success: true, leaveRequest: record });
});

router.post('/leave-request/:id/approve', (req: TenantReq, res: Response) => {
  const record = leaveRequests.get(String(req.params.id));
  if (!record) {
    res.status(404).json({ success: false, message: 'Leave request not found.' });
    return;
  }
  record.status = 'APPROVED';
  record.gatePassReady = true;
  record.approvedBy = req.user?.id || req.body?.approvedBy || 'ADMIN';
  record.approvedAt = new Date().toISOString();
  leaveRequests.set(String(record.id), record);
  res.json({ success: true, leaveRequest: record });
});

export default router;
