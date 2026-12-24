/**
 * Live Online Classroom Repository
 * Manages Dual-Mode LiveClassSession records & LiveAttendanceLog tracking
 * with PostgreSQL Prisma + deterministic offline memory fallback.
 */

const crypto = require('crypto');
const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const memorySessions = [];
const memoryAttendanceLogs = [];

function buildRoomSlug(tenantSlug = 'rizex', sessionId = '') {
  const safeTenant = String(tenantSlug || 'rizex')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 16) || 'rizex';
  const shortId = String(sessionId || 'live')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-8) || 'cls';
  const randomHash = crypto.randomBytes(4).toString('hex');
  return `RizeX-${safeTenant}-${shortId}-${randomHash}`;
}

class LiveClassRepository {
  async createSession(data) {
    const id = data.id || `live-${crypto.randomUUID()}`;
    const mode = data.mode === 'EXTERNAL_LINK' ? 'EXTERNAL_LINK' : 'IN_APP_BUILT_IN';
    const status = ['SCHEDULED', 'LIVE', 'ENDED'].includes(data.status) ? data.status : 'LIVE';
    const sectionId = data.sectionId && String(data.sectionId).trim() !== '' ? String(data.sectionId).trim() : null;
    const roomSlug = mode === 'IN_APP_BUILT_IN'
      ? (data.roomSlug || buildRoomSlug(data.tenantSlug, id))
      : null;

    const record = {
      id,
      tenantId: data.tenantId,
      classId: data.classId,
      className: data.className || data.classId,
      sectionId,
      sectionName: data.sectionName || (sectionId ? sectionId : 'সকল শাখা (All Sections)'),
      subjectId: data.subjectId,
      subjectName: data.subjectName || data.subjectId,
      teacherId: data.teacherId,
      teacherName: data.teacherName || 'শ্রেণি শিক্ষক',
      title: String(data.title || '').trim(),
      mode,
      meetingUrl: mode === 'EXTERNAL_LINK' ? String(data.meetingUrl || '').trim() : null,
      roomSlug,
      status,
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
      startedAt: status === 'LIVE' ? (data.startedAt ? new Date(data.startedAt) : new Date()) : null,
      endedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      notifiedCount: Number(data.notifiedCount || 0),
    };

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.liveClassSession) {
      memorySessions.unshift(record);
      return this._enrichMemorySession(record);
    }

    try {
      const created = await prisma.liveClassSession.create({
        data: {
          id: record.id,
          tenantId: record.tenantId,
          classId: record.classId,
          sectionId: record.sectionId,
          subjectId: record.subjectId,
          teacherId: record.teacherId,
          title: record.title,
          mode: record.mode,
          meetingUrl: record.meetingUrl,
          roomSlug: record.roomSlug,
          status: record.status,
          scheduledAt: record.scheduledAt,
          startedAt: record.startedAt,
        },
        include: {
          academicClass: true,
          section: true,
          subject: true,
          teacher: true,
        },
      });
      return this._normalizePrismaSession(created, record);
    } catch (err) {
      logger.warn(`[LiveClassRepo] Fallback to memory createSession: ${err.message}`);
      memorySessions.unshift(record);
      return this._enrichMemorySession(record);
    }
  }

  async findSessionById(tenantId, sessionId) {
    if (!tenantId || !sessionId) return null;

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.liveClassSession) {
      const found = memorySessions.find((s) => s.id === sessionId && s.tenantId === tenantId);
      return found ? this._enrichMemorySession(found) : null;
    }

    try {
      const found = await prisma.liveClassSession.findFirst({
        where: { id: sessionId, tenantId },
        include: {
          academicClass: true,
          section: true,
          subject: true,
          teacher: true,
          attendanceLogs: true,
        },
      });
      if (found) return this._normalizePrismaSession(found);
    } catch (err) {
      // Fallback to memory lookup
    }

    const mem = memorySessions.find((s) => s.id === sessionId && s.tenantId === tenantId);
    return mem ? this._enrichMemorySession(mem) : null;
  }

  async listSessions(tenantId, filters = {}) {
    if (!tenantId) return [];

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.liveClassSession) {
      return this._filterMemorySessions(tenantId, filters);
    }

    try {
      const where = { tenantId };
      if (filters.status) where.status = filters.status;
      if (filters.classId) where.classId = filters.classId;
      if (filters.sectionId) where.sectionId = filters.sectionId;
      if (filters.teacherId) where.teacherId = filters.teacherId;

      const list = await prisma.liveClassSession.findMany({
        where,
        include: {
          academicClass: true,
          section: true,
          subject: true,
          teacher: true,
          attendanceLogs: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return list.map((s) => this._normalizePrismaSession(s));
    } catch (err) {
      return this._filterMemorySessions(tenantId, filters);
    }
  }

  async listActiveForStudent(tenantId, classId, sectionId = null) {
    if (!tenantId || !classId) return [];

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.liveClassSession) {
      const allLive = this._filterMemorySessions(tenantId, { status: 'LIVE', classId });
      return allLive.filter((s) => !s.sectionId || String(s.sectionId).trim() === '' || (sectionId && s.sectionId === sectionId));
    }

    try {
      const where = {
        tenantId,
        status: 'LIVE',
        classId,
        OR: sectionId
          ? [{ sectionId: null }, { sectionId }]
          : [{ sectionId: null }],
      };

      const list = await prisma.liveClassSession.findMany({
        where,
        include: {
          academicClass: true,
          section: true,
          subject: true,
          teacher: true,
          attendanceLogs: true,
        },
        orderBy: { startedAt: 'desc' },
      });
      return list.map((s) => this._normalizePrismaSession(s));
    } catch (err) {
      const allLive = this._filterMemorySessions(tenantId, { status: 'LIVE', classId });
      return allLive.filter((s) => !s.sectionId || String(s.sectionId).trim() === '' || (sectionId && s.sectionId === sectionId));
    }
  }

  async updateStatus(tenantId, sessionId, nextStatus, updates = {}) {
    const normalized = String(nextStatus || '').toUpperCase();
    const validStatus = ['SCHEDULED', 'LIVE', 'ENDED'].includes(normalized) ? normalized : 'ENDED';

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.liveClassSession) {
      const found = memorySessions.find((s) => s.id === sessionId && s.tenantId === tenantId);
      if (!found) return null;
      found.status = validStatus;
      found.updatedAt = new Date();
      if (validStatus === 'LIVE') found.startedAt = new Date();
      if (validStatus === 'ENDED') found.endedAt = new Date();
      if (typeof updates.notifiedCount === 'number') found.notifiedCount = updates.notifiedCount;
      return this._enrichMemorySession(found);
    }

    try {
      const data = { status: validStatus };
      if (validStatus === 'LIVE') data.startedAt = new Date();
      if (validStatus === 'ENDED') data.endedAt = new Date();

      const updated = await prisma.liveClassSession.updateMany({
        where: { id: sessionId, tenantId },
        data,
      });
      if (updated.count === 0) return null;
      return this.findSessionById(tenantId, sessionId);
    } catch (err) {
      const found = memorySessions.find((s) => s.id === sessionId && s.tenantId === tenantId);
      if (!found) return null;
      found.status = validStatus;
      found.updatedAt = new Date();
      if (validStatus === 'ENDED') found.endedAt = new Date();
      return this._enrichMemorySession(found);
    }
  }

  async logAttendance(tenantId, sessionId, studentId, meta = {}) {
    if (!tenantId || !sessionId || !studentId) return null;

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.liveAttendanceLog) {
      let existing = memoryAttendanceLogs.find(
        (l) => l.sessionId === sessionId && l.studentId === studentId && l.tenantId === tenantId
      );
      if (!existing) {
        existing = {
          id: `latt-${crypto.randomUUID()}`,
          tenantId,
          sessionId,
          studentId,
          studentIdCode: meta.studentIdCode || studentId,
          studentName: meta.studentName || 'শিক্ষার্থী',
          rollNumber: meta.rollNumber || '—',
          joinedAt: new Date(),
        };
        memoryAttendanceLogs.push(existing);
      }
      return existing;
    }

    try {
      const log = await prisma.liveAttendanceLog.upsert({
        where: {
          sessionId_studentId: { sessionId, studentId },
        },
        update: {},
        create: {
          tenantId,
          sessionId,
          studentId,
          joinedAt: new Date(),
        },
      });
      return log;
    } catch (err) {
      let existing = memoryAttendanceLogs.find(
        (l) => l.sessionId === sessionId && l.studentId === studentId && l.tenantId === tenantId
      );
      if (!existing) {
        existing = {
          id: `latt-${crypto.randomUUID()}`,
          tenantId,
          sessionId,
          studentId,
          studentIdCode: meta.studentIdCode || studentId,
          studentName: meta.studentName || 'শিক্ষার্থী',
          rollNumber: meta.rollNumber || '—',
          joinedAt: new Date(),
        };
        memoryAttendanceLogs.push(existing);
      }
      return existing;
    }
  }

  async listAttendance(tenantId, sessionId) {
    if (!tenantId || !sessionId) return [];

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.liveAttendanceLog) {
      return memoryAttendanceLogs
        .filter((l) => l.tenantId === tenantId && l.sessionId === sessionId)
        .sort((a, b) => new Date(a.joinedAt) - new Date(b.joinedAt));
    }

    try {
      const rows = await prisma.liveAttendanceLog.findMany({
        where: { tenantId, sessionId },
        include: {
          student: {
            include: { user: true },
          },
        },
        orderBy: { joinedAt: 'asc' },
      });
      return rows.map((r) => ({
        id: r.id,
        tenantId: r.tenantId,
        sessionId: r.sessionId,
        studentId: r.studentId,
        studentIdCode: r.student?.studentIdCode || r.studentId,
        studentName: r.student?.user?.fullNameBn || r.student?.user?.fullName || 'শিক্ষার্থী',
        joinedAt: r.joinedAt,
      }));
    } catch (err) {
      return memoryAttendanceLogs.filter((l) => l.tenantId === tenantId && l.sessionId === sessionId);
    }
  }

  _filterMemorySessions(tenantId, filters = {}) {
    let list = memorySessions.filter((s) => s.tenantId === tenantId);
    if (filters.status) list = list.filter((s) => s.status === filters.status);
    if (filters.classId) list = list.filter((s) => s.classId === filters.classId);
    if (filters.sectionId) list = list.filter((s) => s.sectionId === filters.sectionId);
    if (filters.teacherId) list = list.filter((s) => s.teacherId === filters.teacherId);
    return list
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((s) => this._enrichMemorySession(s));
  }

  _enrichMemorySession(s) {
    const attendees = memoryAttendanceLogs.filter((l) => l.sessionId === s.id && l.tenantId === s.tenantId);
    return {
      ...s,
      attendeeCount: attendees.length,
      attendees,
    };
  }

  _normalizePrismaSession(row, meta = {}) {
    const attendees = Array.isArray(row.attendanceLogs) ? row.attendanceLogs : [];
    return {
      id: row.id,
      tenantId: row.tenantId,
      classId: row.classId,
      className: row.academicClass?.nameBn || row.academicClass?.name || meta.className || row.classId,
      sectionId: row.sectionId,
      sectionName: row.section?.nameBn || row.section?.name || meta.sectionName || 'সকল শাখা (All Sections)',
      subjectId: row.subjectId,
      subjectName: row.subject?.nameBn || row.subject?.name || meta.subjectName || row.subjectId,
      teacherId: row.teacherId,
      teacherName: row.teacher?.fullNameBn || row.teacher?.fullName || meta.teacherName || 'শ্রেণি শিক্ষক',
      title: row.title,
      mode: row.mode,
      meetingUrl: row.meetingUrl,
      roomSlug: row.roomSlug,
      status: row.status,
      scheduledAt: row.scheduledAt,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      attendeeCount: attendees.length,
      attendees,
    };
  }
}

export default new LiveClassRepository();
module.exports.buildRoomSlug = buildRoomSlug;
