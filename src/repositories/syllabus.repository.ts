/**
 * Syllabus & Curriculum Repository
 * 5-Tab Syllabus Builder, Monthly Pacing Roadmap, Marks Distribution,
 * Teacher Progress & Accountability, and Resource Vault + Version History.
 * Strictly scoped by tenantId.
 */

const crypto = require('crypto');
const { prisma } = require('../config/database');
const _routineRepo_mod = require('./routine.repository');

const routineRepo = _routineRepo_mod?.default || _routineRepo_mod;

class SyllabusRepository {
  constructor() {
    this.memPlans = new Map();
  }

  _useDb() {
    return process.env.DB_DISABLED !== 'true' && prisma;
  }

  async ensureSeed(tenantId) {
    const existing = await this.getPlans(tenantId);
    if (existing.length > 0) return existing;
    return [
      await this.smartGenerate(tenantId, {
        stream: 'GENERAL',
        academicYear: '2026-2027',
        classKey: 'CLASS_6',
        groupStream: 'General',
        examTermLabel: 'Annual',
        actorName: 'System Seed',
      }),
    ];
  }

  async getPlans(tenantId, filters = {}) {
    if (this._useDb()) {
      const where = { tenantId };
      if (filters.academicYear && filters.academicYear !== 'ALL') where.academicYear = filters.academicYear;
      if (filters.classKey && filters.classKey !== 'ALL') where.classKey = filters.classKey;
      if (filters.groupStream && filters.groupStream !== 'ALL') where.groupStream = filters.groupStream;
      if (filters.examTermLabel && filters.examTermLabel !== 'ALL') where.examTermLabel = filters.examTermLabel;
      return prisma.syllabusPlan.findMany({
        where,
        include: {
          subjects: { include: { chapters: { orderBy: [{ targetMonth: 'asc' }, { targetWeek: 'asc' }] } } },
          resources: { orderBy: { createdAt: 'desc' } },
          auditLogs: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { updatedAt: 'desc' },
      });
    }
    const list = this.memPlans.get(tenantId) || [];
    return list.filter((p) => {
      if (filters.academicYear && filters.academicYear !== 'ALL' && p.academicYear !== filters.academicYear) return false;
      if (filters.classKey && filters.classKey !== 'ALL' && p.classKey !== filters.classKey) return false;
      if (filters.groupStream && filters.groupStream !== 'ALL' && p.groupStream !== filters.groupStream) return false;
      if (filters.examTermLabel && filters.examTermLabel !== 'ALL' && p.examTermLabel !== filters.examTermLabel) return false;
      return true;
    });
  }

  async getPlanById(tenantId, planId) {
    if (this._useDb()) {
      return prisma.syllabusPlan.findFirst({
        where: { id: planId, tenantId },
        include: {
          subjects: { include: { chapters: { orderBy: [{ targetMonth: 'asc' }, { targetWeek: 'asc' }] } } },
          resources: { orderBy: { createdAt: 'desc' } },
          auditLogs: { orderBy: { createdAt: 'desc' } },
        },
      });
    }
    return (this.memPlans.get(tenantId) || []).find((p) => p.id === planId) || null;
  }

  async createPlan(tenantId, data, actorName = 'Admin') {
    const plan = {
      id: crypto.randomUUID(),
      tenantId,
      academicYear: data.academicYear || '2026-2027',
      classKey: data.classKey || 'CLASS_6',
      groupStream: data.groupStream || 'General',
      examTermLabel: data.examTermLabel || 'Annual',
      titleEn: data.titleEn || `${data.classKey || 'Class 6'} Syllabus Plan`,
      titleBn: data.titleBn || `${data.classKey || '৬ষ্ঠ শ্রেণি'} সিলেবাস পরিকল্পনা`,
      targetDate: data.targetDate ? new Date(data.targetDate) : new Date('2026-11-15'),
      isLocked: false,
      isPublished: false,
      versionNumber: 1,
    };

    if (this._useDb()) {
      const created = await prisma.syllabusPlan.create({
        data: {
          ...plan,
          auditLogs: {
            create: { id: crypto.randomUUID(), tenantId, action: 'CREATED', summary: 'Syllabus plan created', actorName },
          },
        },
        include: { subjects: { include: { chapters: true } }, resources: true, auditLogs: true },
      });
      return created;
    }

    const full = {
      ...plan,
      subjects: [],
      resources: [],
      auditLogs: [{ id: crypto.randomUUID(), action: 'CREATED', summary: 'Syllabus plan created', actorName, createdAt: new Date() }],
    };
    const list = this.memPlans.get(tenantId) || [];
    list.unshift(full);
    this.memPlans.set(tenantId, list);
    return full;
  }

  async smartGenerate(tenantId, { stream = 'GENERAL', academicYear = '2026-2027', classKey = 'CLASS_6', groupStream = 'General', examTermLabel = 'Annual', actorName = 'Admin' }) {
    const templates = {
      GENERAL: [
        { code: '101', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', fullMarks: 100, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, passMarks: 33 },
        { code: '107', nameEn: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', fullMarks: 100, cqMarks: 100, mcqMarks: 0, practicalMarks: 0, passMarks: 33 },
        { code: '109', nameEn: 'Mathematics', nameBn: 'গণিত', fullMarks: 100, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, passMarks: 33 },
        { code: '127', nameEn: 'Science', nameBn: 'বিজ্ঞান', fullMarks: 100, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, passMarks: 33 },
      ],
      MADRASA: [
        { code: 'QUR-101', nameEn: 'Al-Quran & Tajweed', nameBn: 'আল-কুরআন ও তাজভীদ', fullMarks: 100, cqMarks: 100, mcqMarks: 0, practicalMarks: 0, passMarks: 33 },
        { code: 'HAD-102', nameEn: 'Al-Hadith & Usul', nameBn: 'আল-হাদীস ও উসূল', fullMarks: 100, cqMarks: 100, mcqMarks: 0, practicalMarks: 0, passMarks: 33 },
        { code: 'FIQ-103', nameEn: 'Al-Fiqh', nameBn: 'আল-ফিকহ', fullMarks: 100, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, passMarks: 33 },
        { code: 'ARB-104', nameEn: 'Arabic Literature', nameBn: 'আরবি সাহিত্য', fullMarks: 100, cqMarks: 100, mcqMarks: 0, practicalMarks: 0, passMarks: 33 },
      ],
      ENGLISH_VERSION: [
        { code: 'EV-101', nameEn: 'English Language & Literature', nameBn: 'ইংরেজি ভাষা ও সাহিত্য', fullMarks: 100, cqMarks: 100, mcqMarks: 0, practicalMarks: 0, passMarks: 33 },
        { code: 'EV-109', nameEn: 'Mathematics (EV)', nameBn: 'গণিত (ইংরেজি ভার্সন)', fullMarks: 100, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, passMarks: 33 },
        { code: 'EV-127', nameEn: 'General Science (EV)', nameBn: 'সাধারণ বিজ্ঞান', fullMarks: 100, cqMarks: 50, mcqMarks: 25, practicalMarks: 25, passMarks: 33 },
      ],
    };

    const chosen = templates[stream] || templates.GENERAL;
    const plan = await this.createPlan(tenantId, {
      academicYear,
      classKey,
      groupStream,
      examTermLabel,
      titleEn: `${classKey} ${stream} Syllabus (${examTermLabel})`,
      titleBn: `${classKey} ${stream} সিলেবাস (${examTermLabel})`,
    }, actorName);

    for (let i = 0; i < chosen.length; i++) {
      const s = chosen[i];
      const subj = await this.addSubject(tenantId, plan.id, {
        subjectCode: s.code,
        subjectNameEn: s.nameEn,
        subjectNameBn: s.nameBn,
        fullMarks: s.fullMarks,
        cqMarks: s.cqMarks,
        mcqMarks: s.mcqMarks,
        practicalMarks: s.practicalMarks,
        passMarks: s.passMarks,
      });
      await this.addChapter(tenantId, subj.id, {
        titleEn: `Chapter 1: Foundations of ${s.nameEn}`,
        titleBn: `অধ্যায় ১: ${s.nameBn} — মৌলিক পাঠ`,
        subTopicsCount: 4,
        bloomLevel: 'UNDERSTAND',
        assessmentType: 'WRITTEN',
        weightPercent: 25,
        priority: 'HIGH',
        targetMonth: 1 + (i % 3),
        targetWeek: 2,
        allocatedPeriods: 8,
        completedPeriods: i === 0 ? 8 : 2,
        isCompleted: i === 0,
      });
      await this.addChapter(tenantId, subj.id, {
        titleEn: `Chapter 2: Applied Concepts`,
        titleBn: `অধ্যায় ২: ব্যবহারিক অনুশীলন`,
        subTopicsCount: 3,
        bloomLevel: 'APPLY',
        assessmentType: 'MCQ',
        weightPercent: 25,
        priority: 'MEDIUM',
        targetMonth: 4 + (i % 3),
        targetWeek: 3,
        allocatedPeriods: 6,
        completedPeriods: 0,
        isCompleted: false,
      });
    }

    return this.getPlanById(tenantId, plan.id);
  }

  async addSubject(tenantId, planId, data) {
    const subj = {
      id: crypto.randomUUID(),
      tenantId,
      syllabusPlanId: planId,
      subjectCode: data.subjectCode || '101',
      subjectNameEn: data.subjectNameEn,
      subjectNameBn: data.subjectNameBn || data.subjectNameEn,
      fullMarks: Number(data.fullMarks || 100),
      cqMarks: Number(data.cqMarks || 70),
      mcqMarks: Number(data.mcqMarks || 30),
      practicalMarks: Number(data.practicalMarks || 0),
      passMarks: Number(data.passMarks || 33),
      teacherStaffId: data.teacherStaffId || null,
      teacherName: data.teacherName || null,
    };

    if (this._useDb()) {
      return prisma.syllabusSubject.create({ data: subj, include: { chapters: true } });
    }
    const plan = await this.getPlanById(tenantId, planId);
    if (plan) {
      plan.subjects.push({ ...subj, chapters: [] });
    }
    return subj;
  }

  async addChapter(tenantId, subjectId, data) {
    const ch = {
      id: crypto.randomUUID(),
      tenantId,
      syllabusSubjectId: subjectId,
      titleEn: data.titleEn,
      titleBn: data.titleBn || data.titleEn,
      subTopicsCount: Number(data.subTopicsCount || 3),
      bloomLevel: data.bloomLevel || 'UNDERSTAND',
      assessmentType: data.assessmentType || 'WRITTEN',
      weightPercent: Number(data.weightPercent || 10),
      priority: data.priority || 'MEDIUM',
      targetMonth: Number(data.targetMonth || 1),
      targetWeek: Number(data.targetWeek || 1),
      allocatedPeriods: Number(data.allocatedPeriods || 6),
      completedPeriods: Number(data.completedPeriods || 0),
      isCompleted: Boolean(data.isCompleted),
      completedAt: data.isCompleted ? new Date() : null,
    };

    if (this._useDb()) return prisma.syllabusChapter.create({ data: ch });
    const plans = this.memPlans.get(tenantId) || [];
    for (const p of plans) {
      const s = p.subjects.find((x) => x.id === subjectId);
      if (s) {
        s.chapters.push(ch);
        break;
      }
    }
    return ch;
  }

  async toggleChapterComplete(tenantId, chapterId) {
    if (this._useDb()) {
      const cur = await prisma.syllabusChapter.findFirst({ where: { id: chapterId, tenantId } });
      if (!cur) return null;
      const nextState = !cur.isCompleted;
      return prisma.syllabusChapter.update({
        where: { id: chapterId },
        data: {
          isCompleted: nextState,
          completedPeriods: nextState ? cur.allocatedPeriods : 0,
          completedAt: nextState ? new Date() : null,
        },
      });
    }
    for (const p of this.memPlans.get(tenantId) || []) {
      for (const s of p.subjects) {
        const ch = s.chapters.find((c) => c.id === chapterId);
        if (ch) {
          ch.isCompleted = !ch.isCompleted;
          ch.completedPeriods = ch.isCompleted ? ch.allocatedPeriods : 0;
          return ch;
        }
      }
    }
    return null;
  }

  async toggleLock(tenantId, planId, actorName = 'Admin') {
    const plan = await this.getPlanById(tenantId, planId);
    if (!plan) return null;
    const nextLocked = !plan.isLocked;
    if (this._useDb()) {
      return prisma.syllabusPlan.update({
        where: { id: planId },
        data: {
          isLocked: nextLocked,
          auditLogs: {
            create: { id: crypto.randomUUID(), tenantId, action: nextLocked ? 'LOCKED' : 'UNLOCKED', summary: `Plan ${nextLocked ? 'locked' : 'unlocked'}`, actorName },
          },
        },
      });
    }
    plan.isLocked = nextLocked;
    plan.auditLogs.unshift({ id: crypto.randomUUID(), action: nextLocked ? 'LOCKED' : 'UNLOCKED', summary: `Plan ${nextLocked ? 'locked' : 'unlocked'}`, actorName, createdAt: new Date() });
    return plan;
  }

  async clonePlan(tenantId, planId, { academicYear, classKey, actorName = 'Admin' }) {
    const src = await this.getPlanById(tenantId, planId);
    if (!src) return null;
    const cloned = await this.createPlan(tenantId, {
      academicYear: academicYear || src.academicYear,
      classKey: classKey || src.classKey,
      groupStream: src.groupStream,
      examTermLabel: src.examTermLabel,
      titleEn: `${src.titleEn} (Copy)`,
      titleBn: `${src.titleBn} (কপি)`,
    }, actorName);

    for (const s of src.subjects || []) {
      const ns = await this.addSubject(tenantId, cloned.id, s);
      for (const ch of s.chapters || []) {
        await this.addChapter(tenantId, ns.id, { ...ch, isCompleted: false, completedPeriods: 0 });
      }
    }
    return this.getPlanById(tenantId, cloned.id);
  }

  async syncTeachersFromRoutine(tenantId, planId) {
    const plan = await this.getPlanById(tenantId, planId);
    if (!plan) return 0;
    const slots = await routineRepo.getSlots(tenantId, { classKey: plan.classKey });
    let updated = 0;
    for (const subj of plan.subjects || []) {
      const match = (slots || []).find(
        (sl) => sl.teacherName && sl.subjectName && sl.subjectName.toLowerCase().includes(subj.subjectNameEn.toLowerCase().split(' ')[0])
      );
      if (match) {
        if (this._useDb()) {
          await prisma.syllabusSubject.update({ where: { id: subj.id }, data: { teacherName: match.teacherName, teacherStaffId: match.teacherStaffId } });
        } else {
          subj.teacherName = match.teacherName;
          subj.teacherStaffId = match.teacherStaffId;
        }
        updated++;
      }
    }
    return updated;
  }

  async addResource(tenantId, planId, data) {
    const rec = {
      id: crypto.randomUUID(),
      tenantId,
      syllabusPlanId: planId,
      titleEn: data.titleEn,
      titleBn: data.titleBn || data.titleEn,
      resourceType: data.resourceType || 'PDF',
      fileUrl: data.fileUrl,
      fileSizeBytes: data.fileSizeBytes || null,
      uploadedBy: data.uploadedBy || 'Admin',
    };
    if (this._useDb()) return prisma.syllabusResource.create({ data: rec });
    const plan = await this.getPlanById(tenantId, planId);
    if (plan) plan.resources.unshift({ ...rec, createdAt: new Date() });
    return rec;
  }

  computeMetrics(plan) {
    if (!plan) {
      return { completionPct: 0, paceStatus: 'ON_TRACK', subjectCount: 0, chapterCount: 0, subTopicCount: 0, allocatedPeriods: 0, completedPeriods: 0, daysLeft: 0 };
    }
    const subjects = plan.subjects || [];
    let chapterCount = 0;
    let completedChapters = 0;
    let subTopicCount = 0;
    let allocatedPeriods = 0;
    let completedPeriods = 0;

    for (const s of subjects) {
      for (const ch of s.chapters || []) {
        chapterCount++;
        if (ch.isCompleted) completedChapters++;
        subTopicCount += Number(ch.subTopicsCount || 0);
        allocatedPeriods += Number(ch.allocatedPeriods || 0);
        completedPeriods += Number(ch.completedPeriods || 0);
      }
    }

    const completionPct = chapterCount > 0 ? Math.round((completedChapters / chapterCount) * 100) : 0;
    const daysLeft = plan.targetDate ? Math.max(0, Math.ceil((new Date(plan.targetDate) - new Date()) / 86400000)) : 45;
    const paceStatus = completionPct >= 50 ? 'ON_TRACK' : (daysLeft < 30 ? 'BEHIND' : 'ON_TRACK');

    return {
      completionPct,
      paceStatus,
      subjectCount: subjects.length,
      chapterCount,
      completedChapters,
      subTopicCount,
      allocatedPeriods,
      completedPeriods,
      daysLeft,
    };
  }
}

export default new SyllabusRepository();
