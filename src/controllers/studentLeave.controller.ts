/**
 * Tiered Student Leave Approval Controller
 */

const _studentLeaveService_mod = require('../services/studentLeave.service');


const studentLeaveService = _studentLeaveService_mod?.default || _studentLeaveService_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _hrRepository_mod = require('../repositories/hr.repository');

const hrRepository = _hrRepository_mod?.default || _hrRepository_mod;
const { getGuardianStudents, isStudentOwnedByGuardian } = require('../services/guardianScope.service');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

function wantsJson(req) {
  return req.xhr || req.query.format === 'json' || (req.headers.accept && req.headers.accept.includes('application/json') && !req.headers.accept.includes('text/html'));
}

class StudentLeaveController {
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const user = req.user;
      const activeTab = req.query.tab || (['SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN'].includes(user?.role) ? 'escalated' : 'requests');

      let studentFilterId = null;
      if (user?.role === 'STUDENT' && user?.studentProfileId) {
        studentFilterId = user.studentProfileId;
      }

      const isGuardian = user?.role === 'PARENT' || user?.role === 'GUARDIAN';
      const isStudent = user?.role === 'STUDENT';

      const [queues, policy, allStaff, scopedStudents] = await Promise.all([
        studentLeaveService.getPortalQueues(tenant.id, user),
        studentLeaveService.resolvePolicy(tenant.id),
        (isGuardian || isStudent) ? Promise.resolve([]) : hrRepository.listStaff(tenant.id).catch(() => []),
        isGuardian
          ? getGuardianStudents(user, tenant.id)
          : isStudent
            ? (user.studentProfileId
                ? studentRepository.findByIdWithDetails(tenant.id, user.studentProfileId).then((s) => (s ? [s] : [])).catch(() => [])
                : Promise.resolve([]))
            : studentRepository.findStudents(tenant.id, { limit: 200, page: 1 }).then((r) => r.students || []).catch(() => []),
      ]);

      let requests = queues.all;
      let myApplications = queues.myApplications;
      if (isGuardian) {
        const allowedIds = new Set(scopedStudents.map((s) => s.id));
        requests = requests.filter((r) => r.studentId && allowedIds.has(r.studentId));
        myApplications = myApplications.filter((r) => r.studentId && allowedIds.has(r.studentId));
      } else if (isStudent && user?.studentProfileId) {
        requests = requests.filter((r) => r.studentId === user.studentProfileId);
        myApplications = myApplications.filter((r) => r.studentId === user.studentProfileId);
      }

      const escalatedQueue = queues.approverInbox;
      const approverCandidates = allStaff || [];

      if (wantsJson(req)) {
        return res.json({
          success: true,
          requests,
          myApplications,
          mentorQueue: (isGuardian || isStudent) ? [] : queues.mentorQueue,
          approverInbox: (isGuardian || isStudent) ? [] : queues.approverInbox,
          escalatedQueue: (isGuardian || isStudent) ? [] : escalatedQueue,
          policy,
          students: scopedStudents,
          allStaff: approverCandidates,
        });
      }

      res.render('leaves/student-leaves', {
        layout: 'layouts/main',
        title: `শিক্ষার্থী ও স্টাফ ছুটি (Leave & Escalation) - ${tenant.name}`,
        requests,
        myApplications,
        mentorQueue: (isGuardian || isStudent) ? [] : queues.mentorQueue,
        approverInbox: (isGuardian || isStudent) ? [] : queues.approverInbox,
        escalatedQueue: (isGuardian || isStudent) ? [] : escalatedQueue,
        policy,
        approverCandidates,
        students: scopedStudents,
        activeTab,
      });
    } catch (err) {
      logger.error('[StudentLeaveController.index]', err);
      next(err);
    }
  }

  async savePolicy(req, res) {
    try {
      const policy = await studentLeaveService.savePolicy(req.tenant.id, req.body);
      if (wantsJson(req)) return res.json({ success: true, policy, message: 'ছুটি অনুমোদন নীতিমালা সংরক্ষিত হয়েছে।' });
      return res.redirect('/student-leaves?tab=policy');
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async submit(req, res) {
    try {
      const user = req.user;
      const payload = { ...req.body };

      if (user?.role === 'PARENT' || user?.role === 'GUARDIAN') {
        payload.requestScope = 'STUDENT';
        const ownedStudent = await isStudentOwnedByGuardian(user, payload.studentId, req.tenant.id);
        if (!ownedStudent) {
          return res.status(403).json({
            success: false,
            code: 'FORBIDDEN',
            message: 'অনুমোদনহীন প্রবেশাধিকার: আপনি শুধুমাত্র আপনার নিজের সন্তানের জন্য ছুটির আবেদন করতে পারবেন।',
          });
        }
        payload.studentId = ownedStudent.id;
      } else if (user?.role === 'STUDENT') {
        payload.requestScope = 'STUDENT';
        if (payload.studentId && user.studentProfileId && payload.studentId !== user.studentProfileId) {
          return res.status(403).json({
            success: false,
            code: 'FORBIDDEN',
            message: 'অনুমোদনহীন প্রবেশাধিকার: আপনি অন্য শিক্ষার্থীর জন্য আবেদন করতে পারবেন না।',
          });
        }
        payload.studentId = user.studentProfileId;
      }

      const leave = await studentLeaveService.submitLeaveRequest(req.tenant, user, payload);
      if (wantsJson(req)) {
        return res.status(201).json({
          success: true,
          leave,
          message: leave.status === 'ESCALATED_PENDING'
            ? `নির্ধারিত সীমা (${leave.maxDirectHoursSnapshot} ঘন্টা) অতিক্রম করায় অধ্যক্ষের অনুমোদনের জন্য প্রেরিত হয়েছে।`
            : 'ছুটির আবেদন জমা হয়েছে।',
        });
      }
      return res.redirect('/student-leaves');
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async teacherAction(req, res) {
    try {
      const result = await studentLeaveService.teacherAction(req.tenant, req.user, req.params.id, req.body);
      return res.json({
        success: true,
        ...result,
        message: result.blockedDirectApproval
          ? 'সীমা অতিক্রম করায় শিক্ষক সরাসরি অনুমোদন করতে পারেননি — উর্ধ্বতন অনুমোদকের নিকট প্রেরিত হয়েছে।'
          : (result.escalated ? 'আবেদনটি উর্ধ্বতন অনুমোদকের নিকট প্রেরণ করা হয়েছে।' : 'সিদ্ধান্ত সংরক্ষিত হয়েছে।'),
      });
    } catch (err) {
      return res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  async seniorDecision(req, res) {
    try {
      const leave = await studentLeaveService.seniorDecision(req.tenant, req.user, req.params.id, req.body);
      return res.json({
        success: true,
        leave,
        message: leave.status === 'APPROVED' ? 'ছুটির আবেদন অনুমোদিত হয়েছে।' : 'ছুটির আবেদন প্রত্যাখ্যাত হয়েছে।',
      });
    } catch (err) {
      return res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  async cancel(req, res) {
    try {
      const leave = await studentLeaveService.cancelRequest(req.tenant.id, req.user, req.params.id);
      return res.json({ success: true, leave, message: 'আবেদন বাতিল করা হয়েছে।' });
    } catch (err) {
      return res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }
}

export default new StudentLeaveController();
