/**
 * Dual-Mode Live Classroom Controller
 * Handles Teacher/Admin Live Class management console, launching External/Built-In classes,
 * ending sessions, attendance retrieval, and the Jitsi Embedded WebRTC Classroom view.
 */

const _liveClassRepository_mod = require('../repositories/liveClass.repository');


const liveClassRepository = _liveClassRepository_mod?.default || _liveClassRepository_mod;
const _notificationRepository_mod = require('../repositories/notification.repository');

const notificationRepository = _notificationRepository_mod?.default || _notificationRepository_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _liveClassService_mod = require('../services/liveClass.service');

const liveClassService = _liveClassService_mod?.default || _liveClassService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class LiveClassController {
  /**
   * GET /teacher/lms/live-classes | /admin/lms/live-classes | /lms/live-classes
   */
  async managePage(req, res, next) {
    try {
      const tenant = req.tenant;
      const [academicData, sessions] = await Promise.all([
        academicRepository.getDashboardData(tenant.id, tenant.instituteType),
        liveClassRepository.listSessions(tenant.id),
      ]);

      const isApi = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));
      if (isApi) {
        return res.json({
          success: true,
          sessions,
          classes: academicData.classes || [],
          sections: academicData.sections || [],
          subjects: academicData.subjects || [],
        });
      }

      const baseRoute = req.baseUrl && req.baseUrl.startsWith('/admin')
        ? '/admin/lms/live-classes'
        : req.baseUrl && req.baseUrl.startsWith('/lms')
          ? '/lms/live-classes'
          : '/teacher/lms/live-classes';

      res.render('lms/live-classes', {
        layout: 'layouts/main',
        title: `লাইভ অনলাইন ক্লাসরুম - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'live-classes',
        tenant,
        user: req.user,
        baseRoute,
        classes: academicData.classes || [],
        sections: academicData.sections || [],
        subjects: academicData.subjects || [],
        sessions,
      });
    } catch (err) {
      logger.error('Error in LiveClassController.managePage:', err);
      next(err);
    }
  }

  /**
   * POST /teacher/lms/live-classes | /admin/lms/live-classes | /lms/live-classes
   */
  async createAndStart(req, res, next) {
    try {
      const tenant = req.tenant;
      const actor = req.user || { id: 'usr-admin-01', fullName: 'Teacher / Admin', role: 'TEACHER' };
      const session = await liveClassService.createAndMaybeStart(tenant, actor, req.body);

      const isApi = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));
      if (isApi) {
        return res.status(201).json({
          success: true,
          message: session.status === 'LIVE'
            ? `লাইভ ক্লাস শুরু হয়েছে! ${session.notifiedCount || 0} জন শিক্ষার্থীকে নোটিফিকেশন পাঠানো হয়েছে।`
            : 'লাইভ ক্লাস শিডিউল করা হয়েছে।',
          session,
          classroomUrl: `/classroom/live/${session.id}`,
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: session.status === 'LIVE'
            ? `লাইভ ক্লাস শুরু হয়েছে! (${session.notifiedCount || 0} জন শিক্ষার্থী নোটিফাইড)`
            : 'লাইভ ক্লাস সফলভাবে শিডিউল করা হয়েছে।',
        };
      }

      if (session.status === 'LIVE' && session.mode === 'IN_APP_BUILT_IN' && req.body.autoOpenClassroom === 'true') {
        return res.redirect(`/classroom/live/${session.id}`);
      }

      const backTarget = req.originalUrl?.startsWith('/admin/')
        ? '/admin/lms/live-classes'
        : req.originalUrl?.startsWith('/lms/')
          ? '/lms/live-classes'
          : '/teacher/lms/live-classes';
      return res.redirect(backTarget);
    } catch (err) {
      logger.error('Error in LiveClassController.createAndStart:', err);
      const isApi = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));
      if (isApi) {
        return res.status(400).json({ success: false, message: err.message });
      }
      if (req.session) {
        req.session.flash = { type: 'error', message: err.message };
      }
      return res.redirect(req.get('Referrer') || '/teacher/lms/live-classes');
    }
  }

  /**
   * POST /teacher/lms/live-classes/:id/start
   */
  async goLive(req, res, next) {
    try {
      const updated = await liveClassService.goLive(req.tenant, req.params.id);
      if (!updated) {
        return res.status(404).json({ success: false, message: 'সেশন খুঁজে পাওয়া যায়নি।' });
      }

      const isApi = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));
      if (isApi) {
        return res.json({ success: true, session: updated, classroomUrl: `/classroom/live/${updated.id}` });
      }
      if (req.session) {
        req.session.flash = { type: 'success', message: 'সেশন এখন লাইভ (LIVE) করা হয়েছে এবং শিক্ষার্থীদের নোটিফাই করা হয়েছে!' };
      }
      return res.redirect(req.get('Referrer') || '/teacher/lms/live-classes');
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /teacher/lms/live-classes/:id/end
   */
  async endSession(req, res, next) {
    try {
      const updated = await liveClassService.endSession(req.tenant.id, req.params.id);
      if (!updated) {
        const isApi = req.xhr || req.headers.accept?.includes('application/json');
        if (isApi) return res.status(404).json({ success: false, message: 'সেশন খুঁজে পাওয়া যায়নি।' });
        return res.redirect('/teacher/lms/live-classes');
      }

      const isApi = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));
      if (isApi) {
        return res.json({ success: true, message: 'লাইভ ক্লাস সফলভাবে সমাপ্ত (ENDED) হয়েছে।', session: updated });
      }

      if (req.session) {
        req.session.flash = { type: 'success', message: 'লাইভ ক্লাস সফলভাবে সমাপ্ত হয়েছে।' };
      }
      return res.redirect(req.get('Referrer') || '/teacher/lms/live-classes');
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /teacher/lms/live-classes/:id/attendees
   */
  async attendees(req, res, next) {
    try {
      const session = await liveClassRepository.findSessionById(req.tenant.id, req.params.id);
      if (!session) {
        return res.status(404).json({ success: false, message: 'সেশন পাওয়া যায়নি।' });
      }
      const logs = await liveClassRepository.listAttendance(req.tenant.id, session.id);
      return res.json({ success: true, session, attendees: logs, totalJoined: logs.length });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /classroom/live/:session_id
   * Launches Embedded Jitsi Meet WebRTC room OR logs attendance & redirects for External Link mode
   */
  async joinClassroom(req, res, next) {
    try {
      const tenant = req.tenant;
      const user = req.user;
      const session = await liveClassRepository.findSessionById(tenant.id, req.params.session_id);

      if (!session) {
        return res.status(404).render('errors/404', {
          layout: 'layouts/main',
          title: 'ক্লাসরুম পাওয়া যায়নি',
          message: 'এই লাইভ ক্লাস সেশনটি পাওয়া যায়নি অথবা অন্য প্রতিষ্ঠানের।',
        });
      }

      const isApi = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));

      // Strictly enforce class/section enrollment isolation for STUDENT role
      let studentRecord = null;
      let studentRoll = null;
      if (user && user.role === 'STUDENT') {
        studentRecord = await liveClassService.resolveLoggedInStudent(tenant.id, user);
        const enr = studentRecord && Array.isArray(studentRecord.enrollments) ? studentRecord.enrollments[0] : null;
        const stClassId = enr ? (enr.classId || enr.academicClassId || enr.academicClass?.id) : null;
        const stSectionId = enr ? (enr.sectionId || enr.section?.id || null) : null;

        const isClassMatch = stClassId && stClassId === session.classId;
        const isSectionMatch = !session.sectionId || (stSectionId && stSectionId === session.sectionId);

        if (!studentRecord || !isClassMatch || !isSectionMatch) {
          if (isApi) {
            return res.status(403).json({
              success: false,
              message: 'এই লাইভ ক্লাসে অংশগ্রহণের অনুমতি শুধুমাত্র নির্ধারিত শ্রেণি ও শাখার শিক্ষার্থীদের জন্য।',
            });
          }
          return res.status(403).render('errors/403', {
            title: 'অনুমোদনহীন প্রবেশাধিকার',
            message: 'আপনি এই লাইভ ক্লাসের নির্ধারিত শ্রেণি বা শাখায় নিবন্ধিত নন।',
            userRole: user.role,
            permissionKey: 'lms.live.join',
            suggestedUrl: '/student',
          });
        }

        studentRoll = enr?.rollNumber || null;

        // Automatically record attendance when live/joining
        if (session.status !== 'ENDED') {
          await liveClassRepository.logAttendance(tenant.id, session.id, studentRecord.id, {
            studentIdCode: studentRecord.studentIdCode,
            studentName: user.fullNameBn || user.fullName,
            rollNumber: studentRoll,
          });
          await notificationRepository.markSessionReadForUser(tenant.id, user.id, session.id);
        }
      }

      if (session.status === 'ENDED') {
        if (isApi) {
          return res.json({ success: false, ended: true, message: 'এই লাইভ ক্লাসটি সমাপ্ত হয়ে গেছে।', session });
        }
        return res.render('lms/classroom', {
          layout: false,
          tenant,
          user,
          session,
          isModerator: user ? user.role !== 'STUDENT' : false,
          participantDisplayName: user ? (user.fullNameBn || user.fullName) : 'Guest',
          studentRoll,
          sessionEnded: true,
        });
      }

      // Mode A: External Meeting Link (Zoom / Google Meet / Teams / YouTube Live)
      if (session.mode === 'EXTERNAL_LINK') {
        const safeUrl = liveClassService.validateExternalUrl(session.meetingUrl);
        if (!safeUrl) {
          return res.status(400).send('Invalid external meeting URL.');
        }
        if (isApi) {
          return res.json({
            success: true,
            mode: 'EXTERNAL_LINK',
            meetingUrl: safeUrl,
            attendanceLogged: Boolean(studentRecord),
          });
        }
        return res.redirect(safeUrl);
      }

      // Mode B: Built-In Embedded Jitsi Meet WebRTC Classroom
      const isModerator = user ? user.role !== 'STUDENT' : false;
      const baseName = user ? (user.fullNameBn || user.fullName || user.username) : 'Participant';
      const participantDisplayName = studentRoll
        ? `${baseName} (Roll: ${studentRoll})`
        : isModerator
          ? `${baseName} (Teacher)`
          : baseName;

      if (isApi) {
        return res.json({
          success: true,
          mode: 'IN_APP_BUILT_IN',
          roomSlug: session.roomSlug,
          isModerator,
          participantDisplayName,
          attendanceLogged: Boolean(studentRecord),
          session,
        });
      }

      return res.render('lms/classroom', {
        layout: false,
        tenant,
        user,
        session,
        isModerator,
        participantDisplayName,
        studentRoll,
        sessionEnded: false,
      });
    } catch (err) {
      logger.error('Error in LiveClassController.joinClassroom:', err);
      next(err);
    }
  }

  /**
   * GET /api/student/live-classes
   * Real-time polling endpoint returning currently LIVE sessions for the logged-in student's class & section
   */
  async getStudentLiveClasses(req, res) {
    try {
      if (!req.user || !req.tenant) {
        return res.status(401).json({ success: false, liveClasses: [], message: 'Authentication required' });
      }
      const student = await liveClassService.resolveLoggedInStudent(req.tenant.id, req.user);
      if (!student) {
        return res.json({ success: true, liveClasses: [] });
      }
      const liveClasses = await liveClassService.getLiveSessionsForStudent(req.tenant.id, student);
      return res.json({
        success: true,
        count: liveClasses.length,
        liveClasses,
      });
    } catch (err) {
      logger.error('Error in LiveClassController.getStudentLiveClasses:', err);
      return res.status(500).json({ success: false, liveClasses: [], message: err.message });
    }
  }
}

export default new LiveClassController();
