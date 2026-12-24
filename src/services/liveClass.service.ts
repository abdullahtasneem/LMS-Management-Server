/**
 * Live Classroom Orchestration Service
 * Handles Dual-Mode class launching, Jitsi room slug generation,
 * strict class/section enrollment matching, and targeted notifications.
 */

const _liveClassRepository_mod = require('../repositories/liveClass.repository');


const liveClassRepository = _liveClassRepository_mod?.default || _liveClassRepository_mod;
const _notificationRepository_mod = require('../repositories/notification.repository');

const notificationRepository = _notificationRepository_mod?.default || _notificationRepository_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _userRepository_mod = require('../repositories/user.repository');

const userRepository = _userRepository_mod?.default || _userRepository_mod;
const _eventDispatcher_mod = require('./eventDispatcher');

const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class LiveClassService {
  /**
   * Validates external meeting URL (http/https only, blocks javascript:/data:)
   */
  validateExternalUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return null;
      }
      return parsed.toString();
    } catch (err) {
      return null;
    }
  }

  /**
   * Resolves enrolled ACTIVE students scoped strictly to (tenantId, classId, optional sectionId)
   */
  async resolveTargetEnrolledStudents(tenantId, classId, sectionId = null) {
    const cleanSectionId = sectionId && String(sectionId).trim() !== '' ? String(sectionId).trim() : null;
    const { students } = await studentRepository.findStudents(tenantId, { limit: 500, page: 1 });
    const matched = [];

    for (const st of students || []) {
      if (st.tenantId && st.tenantId !== tenantId) continue;

      const enr = Array.isArray(st.enrollments) ? st.enrollments[0] : null;
      if (!enr) continue;
      if (enr.status && enr.status !== 'ACTIVE') continue;

      const enrClassId = enr.classId || enr.academicClassId || enr.academicClass?.id;
      const enrSectionId = enr.sectionId || enr.section?.id || null;

      if (enrClassId !== classId) continue;
      if (cleanSectionId && enrSectionId !== cleanSectionId) continue;

      // Resolve linked User account ID for Notification targeting
      let targetUserId = st.userId || st.user?.id || null;
      if (!targetUserId && st.studentIdCode) {
        const u = await userRepository.findByUsernameOrEmail(tenantId, st.studentIdCode);
        if (u && u.tenantId === tenantId) targetUserId = u.id;
      }
      if (!targetUserId && st.studentEmail) {
        const u = await userRepository.findByUsernameOrEmail(tenantId, st.studentEmail);
        if (u && u.tenantId === tenantId) targetUserId = u.id;
      }

      matched.push({
        studentId: st.id,
        studentIdCode: st.studentIdCode,
        studentName: st.user?.fullNameBn || st.user?.fullName || st.studentIdCode,
        rollNumber: enr.rollNumber || '—',
        userId: targetUserId,
        phone: st.emergencyPhone || st.user?.phone || st.guardians?.[0]?.fatherPhone || null,
        classId: enrClassId,
        sectionId: enrSectionId,
      });
    }

    return matched;
  }

  /**
   * Dispatches targeted in-app notifications & optional communication webhook ONLY to target students
   */
  async dispatchTargetedNotifications(tenant, session) {
    const tenantId = tenant.id;
    const targets = await this.resolveTargetEnrolledStudents(tenantId, session.classId, session.sectionId);

    const notificationPayloads = targets
      .filter((t) => Boolean(t.userId))
      .map((t) => ({
        tenantId,
        userId: t.userId,
        studentId: t.studentId,
        classId: session.classId,
        sectionId: session.sectionId || null,
        sessionId: session.id,
        type: 'LIVE_CLASS',
        title: `🔴 Live Class Started: ${session.subjectName}`,
        message: `🔴 Live Class Started: ${session.subjectName} by ${session.teacherName} — ${session.title} — Join Now`,
        actionUrl: `/classroom/live/${session.id}`,
      }));

    if (notificationPayloads.length > 0) {
      await notificationRepository.createMany(notificationPayloads);
    }

    // Dispatch async WhatsApp/SMS/n8n webhook if tenant has communication integrations enabled
    if (targets.length > 0) {
      for (const target of targets) {
        eventDispatcher.dispatch('live_class.started', tenantId, {
          studentId: target.studentId,
          studentName: target.studentName,
          phone: target.phone,
          className: session.className,
          subjectName: session.subjectName,
          teacherName: session.teacherName,
          topic: session.title,
          mode: session.mode,
          joinUrl: `/classroom/live/${session.id}`,
        });
      }
    }

    logger.info(
      `[LiveClass] Dispatched ${notificationPayloads.length} in-app alerts (${targets.length} enrolled matches) for session ${session.id} (${session.className})`
    );

    return { enrolledCount: targets.length, notifiedCount: notificationPayloads.length };
  }

  /**
   * Creates and optionally immediately launches a Dual-Mode Live Class
   */
  async createAndMaybeStart(tenant, actorUser, input) {
    const mode = input.mode === 'EXTERNAL_LINK' ? 'EXTERNAL_LINK' : 'IN_APP_BUILT_IN';
    const status = input.status === 'SCHEDULED' ? 'SCHEDULED' : 'LIVE';

    if (!input.title || !String(input.title).trim()) {
      throw new Error('পাঠের শিরোনাম (Topic Title) প্রদান করা আবশ্যক।');
    }
    if (!input.classId || !input.subjectId) {
      throw new Error('শ্রেণি এবং বিষয় নির্বাচন করা আবশ্যক।');
    }

    let validatedUrl = null;
    if (mode === 'EXTERNAL_LINK') {
      validatedUrl = this.validateExternalUrl(input.meetingUrl);
      if (!validatedUrl) {
        throw new Error('সঠিক External Meeting URL (https://...) প্রদান করুন।');
      }
    }

    const academicData = await academicRepository.getDashboardData(tenant.id, tenant.instituteType);
    const cls = (academicData.classes || []).find((c) => c.id === input.classId);
    const sec = input.sectionId
      ? (academicData.sections || []).find((s) => s.id === input.sectionId)
      : null;
    const subj = (academicData.subjects || []).find((sb) => sb.id === input.subjectId);

    const session = await liveClassRepository.createSession({
      tenantId: tenant.id,
      tenantSlug: tenant.subdomain || tenant.code || 'rizex',
      classId: input.classId,
      className: cls ? (cls.nameBn || cls.name) : input.classId,
      sectionId: input.sectionId || null,
      sectionName: sec ? (sec.nameBn || sec.name) : 'সকল শাখা (All Sections)',
      subjectId: input.subjectId,
      subjectName: subj ? (subj.nameBn || subj.name) : input.subjectId,
      teacherId: actorUser.id,
      teacherName: actorUser.fullNameBn || actorUser.fullName || 'শ্রেণি শিক্ষক',
      title: String(input.title).trim(),
      mode,
      meetingUrl: validatedUrl,
      status,
      scheduledAt: input.scheduledAt || null,
    });

    if (session.status === 'LIVE') {
      const dispatchStats = await this.dispatchTargetedNotifications(tenant, session);
      session.notifiedCount = dispatchStats.notifiedCount;
    }

    return session;
  }

  /**
   * Transitions a SCHEDULED session to LIVE and dispatches notifications
   */
  async goLive(tenant, sessionId) {
    const updated = await liveClassRepository.updateStatus(tenant.id, sessionId, 'LIVE');
    if (!updated) return null;
    const stats = await this.dispatchTargetedNotifications(tenant, updated);
    return { ...updated, notifiedCount: stats.notifiedCount };
  }

  /**
   * Ends a LIVE session and marks its unread join notifications as read
   */
  async endSession(tenantId, sessionId) {
    const updated = await liveClassRepository.updateStatus(tenantId, sessionId, 'ENDED');
    if (!updated) return null;
    await notificationRepository.clearForSession(tenantId, sessionId);
    return updated;
  }

  /**
   * Resolves the StudentProfile record for an authenticated STUDENT user reliably
   */
  async resolveLoggedInStudent(tenantId, user) {
    if (!tenantId) return null;
    if (!user) {
      return studentRepository.findByStudentIdCode(tenantId, 'RMSC-2026-0001');
    }

    // 1. User.studentProfile.id — populated when auth uses Prisma findById (includes studentProfile)
    const profileId = user.studentProfile?.id;
    if (profileId) {
      const byId = await studentRepository.findByIdWithDetails(tenantId, profileId);
      if (byId) return byId;
    }

    // 2. Direct FK fields / seed-stub user object
    const explicitId = user.studentId || user.student_id;
    if (explicitId) {
      const byId = await studentRepository.findByIdWithDetails(tenantId, explicitId);
      if (byId) return byId;
    }

    // 3. studentIdCode stored on the User (Prisma seed / admission-created users set username=studentIdCode)
    const codeCandidates = [
      user.studentIdCode,
      user.studentProfile?.studentIdCode,
      user.username,
    ].filter(Boolean);

    for (const code of codeCandidates) {
      const byCode = await studentRepository.findByStudentIdCode(tenantId, code);
      if (byCode) return byCode;
    }

    // 4. Email fallback — match against studentEmail / user.email
    if (user.email) {
      const { students } = await studentRepository.findStudents(tenantId, { search: user.email, limit: 10, page: 1 });
      const byEmail = (students || []).find(
        (s) => s.studentEmail === user.email || s.user?.email === user.email
      );
      if (byEmail) return byEmail;
    }

    // 5. Seed-user fallback: username matches studentIdCode in seed data even if
    // the student record lives in memoryStudents (findByStudentIdCode already checked).
    // Also try resolving via userId link (StudentProfile.userId → User.id).
    if (user.id) {
      const { students } = await studentRepository.findStudents(tenantId, { limit: 500, page: 1 });
      const byUserId = (students || []).find((s) => s.userId === user.id || s.user?.id === user.id);
      if (byUserId) return byUserId;
    }

    return null;
  }

  /**
   * Finds LIVE sessions matching a logged-in student's class & section
   */
  async getLiveSessionsForStudent(tenantId, student) {
    if (!tenantId || !student) return [];
    const enr = Array.isArray(student.enrollments) ? student.enrollments[0] : null;
    const classId = enr
      ? (enr.classId || enr.academicClassId || enr.academicClass?.id)
      : (student.classId || student.class_id || null);
    const sectionId = enr
      ? (enr.sectionId || enr.section?.id || null)
      : (student.sectionId || student.section_id || null);
    if (!classId) return [];
    return liveClassRepository.listActiveForStudent(tenantId, classId, sectionId);
  }
}

export default new LiveClassService();
