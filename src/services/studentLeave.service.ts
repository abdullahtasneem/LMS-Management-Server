/**
 * Tiered Student Leave Approval & Automatic Escalation Service
 * Strictly scoped by tenant_id.
 * Enforces server-side duration thresholds, escalation chains,
 * immutable LeaveApprovalLog audit trails, and Attendance/GatePass guards.
 */

const { prisma } = require('../config/database');
const _userRepository_mod = require('../repositories/user.repository');

const userRepository = _userRepository_mod?.default || _userRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _notificationRepository_mod = require('../repositories/notification.repository');

const notificationRepository = _notificationRepository_mod?.default || _notificationRepository_mod;
const { isStudentOwnedByGuardian } = require('./guardianScope.service');
const _eventDispatcher_mod = require('./eventDispatcher');

const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const memoryPolicies = new Map(); // tenantId -> array of policy objects
const memoryRequests = [];
const memoryLogs = [];

const SENIOR_ROLES = new Set(['SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN']);

function defaultPolicy(tenantId) {
  return {
    id: `lpol-default-${tenantId}`,
    tenantId,
    classId: null,
    departmentId: null,
    maxDirectHours: 6,
    maxDirectDays: null,
    allowTeacherDirectApprove: true,
    escalationTargetRole: 'INSTITUTE_ADMIN',
    approverStaffId: null,
    approverUserId: null,
    primaryApproverStaffId: null,
    escalationApproverStaffId: null,
    fallbackRole: 'CO_ADMIN',
    isActive: true,
  };
}

class StudentLeaveService {
  async getPolicies(tenantId) {
    const list = memoryPolicies.get(tenantId) || [defaultPolicy(tenantId)];
    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.leaveApprovalPolicy) {
      try {
        const dbRows = await prisma.leaveApprovalPolicy.findMany({ where: { tenantId, isActive: true } });
        if (dbRows.length > 0) return dbRows;
      } catch (err) {
        logger.debug('[StudentLeaveService] DB getPolicies fallback:', err.message);
      }
    }
    return list;
  }

  async resolvePolicy(tenantId, { classId = null, departmentId = null } = {}) {
    const policies = await this.getPolicies(tenantId);
    const exact = policies.find((p) =>
      p.isActive !== false &&
      ((classId && p.classId === classId) || (departmentId && p.departmentId === departmentId))
    );
    if (exact) return exact;
    return policies.find((p) => p.isActive !== false && !p.classId && !p.departmentId) || defaultPolicy(tenantId);
  }

  async savePolicy(tenantId, input = {}) {
    const current = memoryPolicies.get(tenantId) || [defaultPolicy(tenantId)];
    const classId = input.classId ? String(input.classId).trim() : null;
    const departmentId = input.departmentId ? String(input.departmentId).trim() : null;

    const record = {
      id: input.id || `lpol-${Date.now().toString(36)}`,
      tenantId,
      classId,
      departmentId,
      maxDirectHours: Math.max(0.5, Number(input.maxDirectHours ?? 6)),
      maxDirectDays: input.maxDirectDays !== undefined && input.maxDirectDays !== '' && input.maxDirectDays !== null
        ? Math.max(0.25, Number(input.maxDirectDays))
        : null,
      allowTeacherDirectApprove: input.allowTeacherDirectApprove !== false && input.allowTeacherDirectApprove !== 'false',
      escalationTargetRole: String(input.escalationTargetRole || 'INSTITUTE_ADMIN').toUpperCase(),
      approverStaffId: input.approverStaffId || null,
      approverUserId: input.approverUserId || null,
      primaryApproverStaffId: input.primaryApproverStaffId || null,
      escalationApproverStaffId: input.escalationApproverStaffId || null,
      fallbackRole: String(input.fallbackRole || 'CO_ADMIN').toUpperCase(),
      isActive: true,
      updatedAt: new Date(),
    };

    const idx = current.findIndex((p) => p.classId === classId && p.departmentId === departmentId);
    if (idx >= 0) current[idx] = { ...current[idx], ...record };
    else current.push(record);
    memoryPolicies.set(tenantId, current);

    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.leaveApprovalPolicy) {
      try {
        await prisma.leaveApprovalPolicy.upsert({
          where: { id: record.id },
          create: record,
          update: record,
        });
      } catch (err) {
        logger.debug('[StudentLeaveService] DB savePolicy fallback:', err.message);
      }
    }
    return record;
  }

  async _resolveStaffByUser(tenantId, user) {
    if (!user) return null;
    const _hrRepo_mod = require('../repositories/hr.repository');

    const hrRepo = _hrRepo_mod?.default || _hrRepo_mod;
    const staffList = await hrRepo.listStaff(tenantId).catch(() => []);
    return (staffList || []).find(
      (s) => (s.linkedUserId && s.linkedUserId === user.id) || (s.userId && s.userId === user.id) || s.id === user.staffId
    ) || null;
  }

  async _resolveApproverTarget(tenantId, policy, { isEscalation = true } = {}) {
    const _hrRepo_mod = require('../repositories/hr.repository');

    const hrRepo = _hrRepo_mod?.default || _hrRepo_mod;
    const staffList = await hrRepo.listStaff(tenantId).catch(() => []);

    // 1. Admin-selected staff approver slot (escalation slot -> primary slot -> legacy approverStaffId)
    const candidateStaffIds = isEscalation
      ? [policy.escalationApproverStaffId, policy.primaryApproverStaffId, policy.approverStaffId]
      : [policy.primaryApproverStaffId, policy.approverStaffId];

    for (const sid of candidateStaffIds) {
      if (!sid) continue;
      const stf = (staffList || []).find((s) => s.id === sid && s.status !== 'INACTIVE');
      if (stf) {
        return {
          staffId: stf.id,
          userId: stf.linkedUserId || stf.userId || null,
          role: stf.systemRole || 'STAFF',
          name: stf.fullNameBn || stf.fullName,
        };
      }
    }

    // 2. Explicit approverUserId if active in this tenant
    if (policy.approverUserId) {
      const u = await userRepository.findById(policy.approverUserId).catch(() => null);
      if (u && u.tenantId === tenantId && u.status === 'ACTIVE') {
        return { staffId: null, userId: u.id, role: u.role, name: u.fullNameBn || u.fullName };
      }
    }

    // 3. Active staff matching escalationTargetRole in this tenant
    const primaryStaff = (staffList || []).find(
      (s) => s.systemRole === policy.escalationTargetRole && s.hasSystemAccess !== false
    );
    if (primaryStaff) {
      return {
        staffId: primaryStaff.id,
        userId: primaryStaff.linkedUserId || primaryStaff.userId || null,
        role: primaryStaff.systemRole,
        name: primaryStaff.fullNameBn || primaryStaff.fullName,
      };
    }

    // 4. Fallback to fallbackRole or primary tenant admin
    const fallbackStaff = (staffList || []).find(
      (s) => s.systemRole === (policy.fallbackRole || 'CO_ADMIN') && s.hasSystemAccess !== false
    );
    if (fallbackStaff) {
      return {
        staffId: fallbackStaff.id,
        userId: fallbackStaff.linkedUserId || fallbackStaff.userId || null,
        role: fallbackStaff.systemRole,
        name: fallbackStaff.fullNameBn || fallbackStaff.fullName,
      };
    }

    const adminUser = await userRepository.findAdminByTenantId(tenantId).catch(() => null);
    if (adminUser) {
      return { staffId: null, userId: adminUser.id, role: adminUser.role, name: adminUser.fullNameBn || adminUser.fullName };
    }

    return { staffId: null, userId: null, role: policy.escalationTargetRole || 'INSTITUTE_ADMIN', name: 'Principal / Admin' };
  }

  async _appendLog({ tenantId, leaveRequestId, actorUserId, actorRole, action, fromStatus, toStatus, note }) {
    const log = {
      id: `llog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenantId,
      leaveRequestId,
      actorUserId: actorUserId || null,
      actorRole: actorRole || null,
      action,
      fromStatus: fromStatus || null,
      toStatus,
      note: note || null,
      createdAt: new Date(),
    };
    memoryLogs.push(log);
    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.leaveApprovalLog) {
      try {
        await prisma.leaveApprovalLog.create({ data: log });
      } catch (_) {}
    }
    return log;
  }

  async _notifyEscalation(tenant, leave, target) {
    try {
      if (target.userId && notificationRepository.createMany) {
        await notificationRepository.createMany([
          {
            tenantId: tenant.id,
            userId: target.userId,
            title: 'অনুমোদনের জন্য ছুটির আবেদন (Escalated Leave)',
            message: `${leave.studentName || 'শিক্ষার্থী'} এর ${leave.durationHours} ঘন্টার ছুটির আবেদন অনুমোদনের জন্য অপেক্ষমাণ।`,
            type: 'LEAVE_ESCALATION',
            link: '/student-leaves?tab=escalated',
          },
        ]);
      }
      await eventDispatcher.dispatch('student.leave_escalated', {
        tenantId: tenant.id,
        leaveRequestId: leave.id,
        studentId: leave.studentId,
        durationHours: leave.durationHours,
        escalatedToRole: target.role,
        escalatedToUserId: target.userId,
      });
    } catch (err) {
      logger.debug('[StudentLeaveService] Notification dispatch warning:', err.message);
    }
  }

  _computeDuration(startAtRaw, endAtRaw) {
    const startAt = new Date(startAtRaw);
    const endAt = new Date(endAtRaw);
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new Error('সঠিক শুরুর এবং শেষের সময় দিন।');
    }
    if (endAt <= startAt) {
      throw new Error('শেষের সময় অবশ্যই শুরুর সময়ের পরে হতে হবে।');
    }
    const durationHours = parseFloat(((endAt.getTime() - startAt.getTime()) / 3600000).toFixed(2));
    const durationDays = parseFloat((durationHours / 24).toFixed(2));
    return { startAt, endAt, durationHours, durationDays };
  }

  _exceedsLimit(durationHours, durationDays, policy) {
    if (durationHours > Number(policy.maxDirectHours || 6)) return true;
    if (policy.maxDirectDays && durationDays > Number(policy.maxDirectDays)) return true;
    return false;
  }

  async submitLeaveRequest(tenant, actorUser, data = {}) {
    const tenantId = tenant.id;
    const requestScope = String(data.requestScope || (data.studentId ? 'STUDENT' : 'STAFF')).toUpperCase();
    const actorStaff = await this._resolveStaffByUser(tenantId, actorUser);

    let student = null;
    let enrollment = {};
    let classId = data.classId || null;
    let sectionId = data.sectionId || null;
    let staffId = data.staffId || (requestScope === 'STAFF' ? actorStaff?.id || null : null);
    let mentorStaffId = data.mentorStaffId || null;
    let applicantName = actorUser?.fullNameBn || actorUser?.fullName || 'Staff Member';
    let applicantCode = actorStaff?.employeeCode || actorUser?.username || '';

    if (requestScope === 'STUDENT') {
      student = await studentRepository.findByIdWithDetails(tenantId, data.studentId);
      if (!student) throw new Error('শিক্ষার্থী খুঁজে পাওয়া যায়নি।');
      enrollment = student.enrollments?.[0] || {};
      classId = classId || enrollment.classId || null;
      sectionId = sectionId || enrollment.sectionId || null;
      mentorStaffId = mentorStaffId || student.mentorStaffId || (actorUser?.role === 'TEACHER' ? actorStaff?.id || null : null);
      applicantName = student.user?.fullNameBn || student.user?.fullName || student.studentIdCode;
      applicantCode = student.studentIdCode;
    }

    const { startAt, endAt, durationHours, durationDays } = this._computeDuration(data.startAt, data.endAt);
    const policy = await this.resolvePolicy(tenantId, { classId, departmentId: data.departmentId || null });
    const exceeds = this._exceedsLimit(durationHours, durationDays, policy);

    let initialStatus = 'PENDING_TEACHER';
    let targetApprover = { staffId: null, userId: null, role: null, name: null };
    if (data.isDraft === true || data.isDraft === 'true') {
      initialStatus = 'DRAFT';
    } else if (requestScope === 'STAFF' || exceeds || !policy.allowTeacherDirectApprove) {
      initialStatus = 'ESCALATED_PENDING';
      targetApprover = await this._resolveApproverTarget(tenantId, policy, { isEscalation: exceeds || requestScope === 'STAFF' });
    } else {
      targetApprover = await this._resolveApproverTarget(tenantId, policy, { isEscalation: false });
    }

    const record = {
      id: `slv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenantId,
      requestScope,
      studentId: student ? student.id : null,
      staffId,
      mentorStaffId,
      studentName: applicantName,
      studentIdCode: applicantCode,
      className: enrollment.className || (requestScope === 'STAFF' ? (actorStaff?.department || 'Staff') : ''),
      sectionName: enrollment.sectionName || '',
      classId,
      sectionId,
      submittedByUserId: actorUser?.id || null,
      submittedByRole: actorUser?.role || 'STUDENT',
      startAt,
      endAt,
      durationHours,
      durationDays,
      reason: String(data.reason || '').trim() || 'জরুরি ব্যক্তিগত ছুটি',
      attachmentUrl: data.attachmentUrl || null,
      status: initialStatus,
      policyId: policy.id,
      maxDirectHoursSnapshot: policy.maxDirectHours,
      exceedsTeacherLimit: exceeds,
      approvedByUserId: null,
      approvedByRole: null,
      escalatedToStaffId: targetApprover.staffId || null,
      escalatedToUserId: targetApprover.userId || null,
      escalatedToRole: targetApprover.role || null,
      escalatedToName: targetApprover.name || null,
      rejectionReason: null,
      decidedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    memoryRequests.unshift(record);
    await this._appendLog({
      tenantId,
      leaveRequestId: record.id,
      actorUserId: actorUser?.id,
      actorRole: actorUser?.role,
      action: initialStatus === 'ESCALATED_PENDING' ? 'AUTO_ESCALATED_ON_SUBMIT' : 'SUBMITTED',
      fromStatus: null,
      toStatus: initialStatus,
      note: initialStatus === 'ESCALATED_PENDING'
        ? `${requestScope === 'STAFF' ? 'স্টাফ ছুটি' : `সীমা (${policy.maxDirectHours} ঘন্টা) অতিক্রম`} — ${targetApprover.name || targetApprover.role}-এর নিকট প্রেরিত।`
        : 'আবেদন জমা দেওয়া হয়েছে।',
    });

    if (initialStatus === 'ESCALATED_PENDING') {
      await this._notifyEscalation(tenant, record, targetApprover);
    }
    return record;
  }

  async teacherAction(tenant, actorUser, requestId, { action, note = '' } = {}) {
    const tenantId = tenant.id;
    const reqObj = memoryRequests.find((r) => r.tenantId === tenantId && r.id === requestId);
    if (!reqObj) throw new Error('ছুটির আবেদনটি খুঁজে পাওয়া যায়নি।');
    if (reqObj.status === 'APPROVED' || reqObj.status === 'REJECTED' || reqObj.status === 'CANCELLED') {
      throw new Error('এই আবেদনটির চূড়ান্ত সিদ্ধান্ত ইতিমধ্যে নেওয়া হয়েছে।');
    }

    const policy = await this.resolvePolicy(tenantId, { classId: reqObj.classId });
    const exceeds = this._exceedsLimit(reqObj.durationHours, reqObj.durationDays, policy);
    const act = String(action || '').toUpperCase();
    const prevStatus = reqObj.status;

    if (act === 'REJECT') {
      reqObj.status = 'REJECTED';
      reqObj.rejectionReason = String(note || 'শিক্ষক কর্তৃক প্রত্যাখ্যাত').trim();
      reqObj.decidedAt = new Date();
      reqObj.updatedAt = new Date();
      await this._appendLog({
        tenantId,
        leaveRequestId: reqObj.id,
        actorUserId: actorUser?.id,
        actorRole: actorUser?.role,
        action: 'TEACHER_REJECTED',
        fromStatus: prevStatus,
        toStatus: 'REJECTED',
        note: reqObj.rejectionReason,
      });
      return { leave: reqObj, escalated: false };
    }

    // Server-side gate: block direct teacher approval if duration exceeds threshold
    if (act === 'FORWARD' || act === 'ESCALATE' || exceeds || !policy.allowTeacherDirectApprove) {
      const target = await this._resolveApproverTarget(tenantId, policy, { isEscalation: true });
      reqObj.status = 'ESCALATED_PENDING';
      reqObj.escalatedToStaffId = target.staffId || null;
      reqObj.escalatedToUserId = target.userId || null;
      reqObj.escalatedToRole = target.role || null;
      reqObj.escalatedToName = target.name || null;
      reqObj.updatedAt = new Date();

      const escalationNote = exceeds
        ? `শিক্ষকের সরাসরি অনুমোদন সীমা (${policy.maxDirectHours} ঘন্টা) অতিক্রম করায় ${target.role} এর নিকট প্রেরণ করা হয়েছে।`
        : (note || 'উর্ধ্বতন অনুমোদকের নিকট প্রেরিত');

      await this._appendLog({
        tenantId,
        leaveRequestId: reqObj.id,
        actorUserId: actorUser?.id,
        actorRole: actorUser?.role,
        action: exceeds && act === 'APPROVE' ? 'BLOCKED_DIRECT_APPROVE_ESCALATED' : 'TEACHER_FORWARDED',
        fromStatus: prevStatus,
        toStatus: 'ESCALATED_PENDING',
        note: escalationNote,
      });
      await this._notifyEscalation(tenant, reqObj, target);
      return {
        leave: reqObj,
        escalated: true,
        blockedDirectApproval: exceeds && act === 'APPROVE',
      };
    }

    if (act === 'APPROVE') {
      reqObj.status = 'APPROVED';
      reqObj.approvedByUserId = actorUser?.id || null;
      reqObj.approvedByRole = actorUser?.role || 'TEACHER';
      reqObj.decidedAt = new Date();
      reqObj.updatedAt = new Date();
      await this._appendLog({
        tenantId,
        leaveRequestId: reqObj.id,
        actorUserId: actorUser?.id,
        actorRole: actorUser?.role,
        action: 'TEACHER_DIRECT_APPROVED',
        fromStatus: prevStatus,
        toStatus: 'APPROVED',
        note: note || `নির্ধারিত সীমা (${policy.maxDirectHours} ঘন্টা)-এর মধ্যে সরাসরি অনুমোদিত।`,
      });
      return { leave: reqObj, escalated: false };
    }

    throw new Error('অকার্যকর অ্যাকশন।');
  }

  async seniorDecision(tenant, actorUser, requestId, { action, note = '' } = {}) {
    const tenantId = tenant.id;
    const reqObj = memoryRequests.find((r) => r.tenantId === tenantId && r.id === requestId);
    if (!reqObj) throw new Error('ছুটির আবেদনটি খুঁজে পাওয়া যায়নি।');

    const actorStaff = await this._resolveStaffByUser(tenantId, actorUser);
    const isAuthorizedSenior = SENIOR_ROLES.has(actorUser?.role)
      || (reqObj.escalatedToStaffId && actorStaff && reqObj.escalatedToStaffId === actorStaff.id)
      || (reqObj.escalatedToUserId && reqObj.escalatedToUserId === actorUser?.id)
      || (reqObj.escalatedToRole && reqObj.escalatedToRole === actorUser?.role);

    if (!isAuthorizedSenior) {
      const err = new Error('এই আবেদনটি অনুমোদন বা বাতিল করার অনুমতি আপনার নেই।');
      err.status = 403;
      throw err;
    }

    const act = String(action || '').toUpperCase();
    const prevStatus = reqObj.status;
    if (act === 'APPROVE') {
      reqObj.status = 'APPROVED';
      reqObj.approvedByUserId = actorUser?.id || null;
      reqObj.approvedByRole = actorUser?.role || 'INSTITUTE_ADMIN';
      reqObj.decidedAt = new Date();
      reqObj.updatedAt = new Date();
      await this._appendLog({
        tenantId,
        leaveRequestId: reqObj.id,
        actorUserId: actorUser?.id,
        actorRole: actorUser?.role,
        action: 'SENIOR_APPROVED',
        fromStatus: prevStatus,
        toStatus: 'APPROVED',
        note: note || 'অধ্যক্ষ / উর্ধ্বতন কর্তৃপক্ষ কর্তৃক অনুমোদিত।',
      });
      return reqObj;
    }

    if (act === 'REJECT') {
      if (!String(note || '').trim()) {
        throw new Error('আবেদন প্রত্যাখ্যান করার কারণ (Rejection Note) উল্লেখ করা আবশ্যক।');
      }
      reqObj.status = 'REJECTED';
      reqObj.rejectionReason = String(note).trim();
      reqObj.decidedAt = new Date();
      reqObj.updatedAt = new Date();
      await this._appendLog({
        tenantId,
        leaveRequestId: reqObj.id,
        actorUserId: actorUser?.id,
        actorRole: actorUser?.role,
        action: 'SENIOR_REJECTED',
        fromStatus: prevStatus,
        toStatus: 'REJECTED',
        note: reqObj.rejectionReason,
      });
      return reqObj;
    }

    throw new Error('অকার্যকর অ্যাকশন।');
  }

  async cancelRequest(tenantId, actorUser, requestId) {
    const reqObj = memoryRequests.find((r) => r.tenantId === tenantId && r.id === requestId);
    if (!reqObj) throw new Error('আবেদনটি খুঁজে পাওয়া যায়নি।');
    if (actorUser?.role === 'PARENT' || actorUser?.role === 'GUARDIAN') {
      const owned = await isStudentOwnedByGuardian(actorUser, reqObj.studentId, tenantId);
      if (!owned) {
        const err = new Error('এই ছুটির আবেদনটি বাতিল করার অনুমতি আপনার নেই।');
        err.status = 403;
        throw err;
      }
    } else if (actorUser?.role === 'STUDENT' && reqObj.studentId !== actorUser.studentProfileId) {
      const err = new Error('এই ছুটির আবেদনটি বাতিল করার অনুমতি আপনার নেই।');
      err.status = 403;
      throw err;
    }
    if (reqObj.status === 'APPROVED') throw new Error('ইতিমধ্যে অনুমোদিত ছুটি বাতিল করা যাবে না।');
    const prev = reqObj.status;
    reqObj.status = 'CANCELLED';
    reqObj.updatedAt = new Date();
    await this._appendLog({
      tenantId,
      leaveRequestId: reqObj.id,
      actorUserId: actorUser?.id,
      actorRole: actorUser?.role,
      action: 'CANCELLED',
      fromStatus: prev,
      toStatus: 'CANCELLED',
      note: 'আবেদনকারী কর্তৃক বাতিল।',
    });
    return reqObj;
  }

  async listRequests(tenantId, filters = {}) {
    let list = memoryRequests.filter((r) => r.tenantId === tenantId);
    if (filters.studentId) list = list.filter((r) => r.studentId === filters.studentId);
    if (filters.status) list = list.filter((r) => r.status === filters.status);
    if (filters.classId) list = list.filter((r) => r.classId === filters.classId);
    return list.map((r) => ({
      ...r,
      logs: memoryLogs.filter((l) => l.tenantId === tenantId && l.leaveRequestId === r.id),
    }));
  }

  async getPortalQueues(tenantId, user) {
    const all = await this.listRequests(tenantId);
    const myStaff = await this._resolveStaffByUser(tenantId, user);
    const myApplications = all.filter(
      (r) => (user && r.submittedByUserId === user.id) || (myStaff && r.staffId === myStaff.id)
    );
    const mentorQueue = all.filter(
      (r) => r.requestScope === 'STUDENT' && ((myStaff && r.mentorStaffId === myStaff.id) || (!r.mentorStaffId && r.status === 'PENDING_TEACHER'))
    );
    const approverInbox = all.filter((r) => {
      if (r.status !== 'ESCALATED_PENDING') return false;
      if (myStaff && r.escalatedToStaffId === myStaff.id) return true;
      if (user && r.escalatedToUserId === user.id) return true;
      if (!r.escalatedToStaffId && !r.escalatedToUserId && SENIOR_ROLES.has(user?.role)) return true;
      return false;
    });
    return { all, myApplications, mentorQueue, approverInbox, myStaff };
  }

  /**
   * Attendance & Gate Pass Guard:
   * Returns true ONLY if an APPROVED leave covers atDate.
   * ESCALATED_PENDING and REJECTED strictly return false.
   */
  async hasApprovedLeaveForStudent(tenantId, studentId, atDate = new Date()) {
    const ts = new Date(atDate).getTime();
    return memoryRequests.some((r) =>
      r.tenantId === tenantId &&
      r.studentId === studentId &&
      r.status === 'APPROVED' &&
      new Date(r.startAt).getTime() <= ts &&
      new Date(r.endAt).getTime() >= ts
    );
  }
}

export default new StudentLeaveService();
