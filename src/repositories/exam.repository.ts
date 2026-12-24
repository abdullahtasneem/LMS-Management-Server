/**
 * Examination Repository
 * Manages Exam Terms, Routine Scheduler, Marks Entry, GPA Engine,
 * Tabulation Broadsheet, and Seat Planning.
 */

const crypto = require('crypto');
const { prisma } = require('../config/database');
const _gradingService_mod = require('../services/gradingService');

const gradingService = _gradingService_mod?.default || _gradingService_mod;
const { toBanglaNumber } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const EXAM_PRESETS_BY_TYPE = {
  KINDERGARTEN_HIGH_SCHOOL: [
    { nameBn: '১ম সাময়িক পরীক্ষা', nameEn: '1st Terminal Examination', shortCode: 'TERM-1', examType: 'TERMINAL', weightagePercentage: 25, sortOrder: 1 },
    { nameBn: '২য় সাময়িক পরীক্ষা', nameEn: '2nd Terminal Examination', shortCode: 'TERM-2', examType: 'TERMINAL', weightagePercentage: 25, sortOrder: 2 },
    { nameBn: 'বার্ষিক পরীক্ষা', nameEn: 'Annual Examination', shortCode: 'ANNUAL', examType: 'ANNUAL', weightagePercentage: 50, sortOrder: 3 },
  ],
  COLLEGE: [
    { nameBn: 'অর্ধবার্ষিক পরীক্ষা', nameEn: 'Half-Yearly Examination', shortCode: 'HALF-YRLY', examType: 'HALF_YEARLY', weightagePercentage: 30, sortOrder: 1 },
    { nameBn: 'প্রাক-নির্বাচনী পরীক্ষা', nameEn: 'Pre-Test Examination', shortCode: 'PRE-TEST', examType: 'PRE_TEST', weightagePercentage: 20, sortOrder: 2 },
    { nameBn: 'নির্বাচনী পরীক্ষা', nameEn: 'Test Examination', shortCode: 'TEST', examType: 'TEST', weightagePercentage: 20, sortOrder: 3 },
    { nameBn: 'বার্ষিক / চূড়ান্ত পরীক্ষা', nameEn: 'Annual Examination', shortCode: 'ANNUAL', examType: 'ANNUAL', weightagePercentage: 30, sortOrder: 4 },
  ],
  UNIVERSITY: [
    { nameBn: 'মিড-টার্ম পরীক্ষা', nameEn: 'Mid-Term Examination', shortCode: 'MID-TERM', examType: 'HALF_YEARLY', weightagePercentage: 40, sortOrder: 1 },
    { nameBn: 'সেমিস্টার ফাইনাল পরীক্ষা', nameEn: 'Semester Final Examination', shortCode: 'FINAL', examType: 'ANNUAL', weightagePercentage: 60, sortOrder: 2 },
  ],
  ALIA_MADRASA: [
    { nameBn: 'প্রথম সাময়িক / সেমিস্টার', nameEn: '1st Term / Semester Examination', shortCode: 'TERM-1', examType: 'TERMINAL', weightagePercentage: 25, sortOrder: 1 },
    { nameBn: 'দ্বিতীয় সাময়িক / অর্ধবার্ষিক', nameEn: '2nd Term / Half-Yearly Examination', shortCode: 'TERM-2', examType: 'HALF_YEARLY', weightagePercentage: 25, sortOrder: 2 },
    { nameBn: 'বার্ষিক / সমাপনী পরীক্ষা', nameEn: 'Annual / Final Examination', shortCode: 'ANNUAL', examType: 'ANNUAL', weightagePercentage: 50, sortOrder: 3 },
  ],
  QAWMI_MADRASA: [
    { nameBn: 'প্রথম সাময়িক (ইমতিহানে আউয়াল)', nameEn: '1st Term Examination', shortCode: 'TERM-1', examType: 'TERMINAL', weightagePercentage: 25, sortOrder: 1 },
    { nameBn: 'দ্বিতীয় সাময়িক (ইমতিহানে ছানী)', nameEn: '2nd Term / Half-Yearly Examination', shortCode: 'TERM-2', examType: 'HALF_YEARLY', weightagePercentage: 25, sortOrder: 2 },
    { nameBn: 'বার্ষিক / সমাপনী ইমতিহান', nameEn: 'Annual / Final Examination', shortCode: 'ANNUAL', examType: 'ANNUAL', weightagePercentage: 50, sortOrder: 3 },
  ],
};

class ExamRepository {
  constructor() {
    this.memoryAcademicSessions = [];
    this.memoryExams = [];
    this.memoryExamRoutines = [];
    this.memoryExamMarks = [];
    this._initializedTenants = new Set();
  }

  /**
   * Initializes tenant examination seed data if not yet seeded in memory
   */
  async ensureTenantSeed(tenantId, instituteType = null) {
    if (this._initializedTenants.has(tenantId)) return;
    this._initializedTenants.add(tenantId);

    const year = new Date().getFullYear();
    const defaultSessionId = `ses-${tenantId.slice(0, 8)}-${year}`;
    if (!this.memoryAcademicSessions.some((s) => s.tenantId === tenantId)) {
      this.memoryAcademicSessions.push({
        id: defaultSessionId,
        tenantId,
        nameEn: String(year),
        nameBn: `শিক্ষাবর্ষ ${toBanglaNumber(year)}`,
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
        isCurrent: true,
        createdAt: new Date(),
      });
    }

    // 1. School Seed Exams
    if (tenantId === 'ten-school-001') {
      this.memoryExams.push(
        {
          id: 'ex-sch-01',
          tenantId,
          title: 'অর্ধ-বার্ষিক মূল্যায়ন পরীক্ষা ২০২৬',
          titleEn: 'Half-Yearly Assessment Examination 2026',
          type: 'HALF_YEARLY',
          academicYear: year,
          startDate: `${year}-06-10`,
          endDate: `${year}-06-25`,
          status: 'COMPLETED',
          isPublished: true,
          publishedAt: new Date(`${year}-07-02`),
          description: 'ষষ্ঠ থেকে দশম শ্রেণির অর্ধবার্ষিক মূল্যায়ন',
        },
        {
          id: 'ex-sch-02',
          tenantId,
          title: 'বার্ষিক মূল্যায়ন পরীক্ষা ২০২৬',
          titleEn: 'Annual Examination 2026',
          type: 'ANNUAL',
          academicYear: year,
          startDate: `${year}-11-20`,
          endDate: `${year}-12-05`,
          status: 'ACTIVE',
          isPublished: false,
          publishedAt: null,
          description: 'বার্ষিক চূড়ান্ত মূল্যায়ন ও শ্রেণি উত্তীর্ণকরণ পরীক্ষা',
        }
      );

      // Seed routine for Class 10 (c-05) in ex-sch-01
      const routineItems = [
        { id: 'rt-01', tenantId, examId: 'ex-sch-01', classId: 'c-05', className: 'Class 10', subjectId: 'sub-01', subjectCode: '101', subjectName: 'বাংলা ১ম পত্র', subjectNameEn: 'Bangla 1st Paper', examDate: `${year}-06-10`, startTime: '10:00 AM', endTime: '01:00 PM', roomNumber: 'কক্ষ নং: ২০৪', invigilatorName: 'মুহাম্মদ কামরুল হাসান' },
        { id: 'rt-02', tenantId, examId: 'ex-sch-01', classId: 'c-05', className: 'Class 10', subjectId: 'sub-02', subjectCode: '107', subjectName: 'ইংরেজি ১ম পত্র', subjectNameEn: 'English 1st Paper', examDate: `${year}-06-12`, startTime: '10:00 AM', endTime: '01:00 PM', roomNumber: 'কক্ষ নং: ২০৪', invigilatorName: 'ফারহানা চৌধুরী' },
        { id: 'rt-03', tenantId, examId: 'ex-sch-01', classId: 'c-05', className: 'Class 10', subjectId: 'sub-03', subjectCode: '109', subjectName: 'সাধারণ গণিত', subjectNameEn: 'General Mathematics', examDate: `${year}-06-15`, startTime: '10:00 AM', endTime: '01:00 PM', roomNumber: 'কক্ষ নং: ২০৫', invigilatorName: 'মুহাম্মদ কামরুল হাসান' },
        { id: 'rt-04', tenantId, examId: 'ex-sch-01', classId: 'c-05', className: 'Class 10', subjectId: 'sub-04', subjectCode: '126', subjectName: 'উচ্চতর গণিত', subjectNameEn: 'Higher Mathematics', examDate: `${year}-06-18`, startTime: '10:00 AM', endTime: '01:00 PM', roomNumber: 'কক্ষ নং: ২০৫', invigilatorName: 'মুহাম্মদ কামরুল হাসান' },
        { id: 'rt-05', tenantId, examId: 'ex-sch-01', classId: 'c-05', className: 'Class 10', subjectId: 'sub-05', subjectCode: '136', subjectName: 'পদার্থবিজ্ঞান', subjectNameEn: 'Physics', examDate: `${year}-06-21`, startTime: '10:00 AM', endTime: '01:00 PM', roomNumber: 'ল্যাবরেটরি কক্ষ ১', invigilatorName: 'ফারহানা চৌধুরী' },
      ];
      this.memoryExamRoutines.push(...routineItems);

      // Seed student marks for Class 10 (Hasibul: stu-school-001, Tasnim: stu-school-002) in ex-sch-01
      const sampleMarks = [
        // Hasibul Islam (Roll 1)
        { id: 'm-01', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-01', studentId: 'stu-school-001', cqMarks: 62, mcqMarks: 26, practicalMarks: 0, totalMarks: 88, isAbsent: false, grade: 'A+', gpa: 5.0 },
        { id: 'm-02', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-02', studentId: 'stu-school-001', cqMarks: 58, mcqMarks: 24, practicalMarks: 0, totalMarks: 82, isAbsent: false, grade: 'A+', gpa: 5.0 },
        { id: 'm-03', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-03', studentId: 'stu-school-001', cqMarks: 66, mcqMarks: 29, practicalMarks: 0, totalMarks: 95, isAbsent: false, grade: 'A+', gpa: 5.0 },
        { id: 'm-04', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-04', studentId: 'stu-school-001', cqMarks: 45, mcqMarks: 23, practicalMarks: 24, totalMarks: 92, isAbsent: false, grade: 'A+', gpa: 5.0 },
        { id: 'm-05', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-05', studentId: 'stu-school-001', cqMarks: 42, mcqMarks: 20, practicalMarks: 23, totalMarks: 85, isAbsent: false, grade: 'A+', gpa: 5.0 },

        // Tasnim Jahan (Roll 2)
        { id: 'm-06', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-01', studentId: 'stu-school-002', cqMarks: 54, mcqMarks: 22, practicalMarks: 0, totalMarks: 76, isAbsent: false, grade: 'A', gpa: 4.0 },
        { id: 'm-07', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-02', studentId: 'stu-school-002', cqMarks: 50, mcqMarks: 21, practicalMarks: 0, totalMarks: 71, isAbsent: false, grade: 'A', gpa: 4.0 },
        { id: 'm-08', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-03', studentId: 'stu-school-002', cqMarks: 58, mcqMarks: 24, practicalMarks: 0, totalMarks: 82, isAbsent: false, grade: 'A+', gpa: 5.0 },
        { id: 'm-09', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-04', studentId: 'stu-school-002', cqMarks: 38, mcqMarks: 18, practicalMarks: 20, totalMarks: 76, isAbsent: false, grade: 'A', gpa: 4.0 },
        { id: 'm-10', tenantId, examId: 'ex-sch-01', classId: 'c-05', subjectId: 'sub-05', studentId: 'stu-school-002', cqMarks: 35, mcqMarks: 17, practicalMarks: 21, totalMarks: 73, isAbsent: false, grade: 'A', gpa: 4.0 },
      ];
      this.memoryExamMarks.push(...sampleMarks);
    }

    // 2. College Seed Exams
    else if (tenantId === 'ten-college-002') {
      this.memoryExams.push({
        id: 'ex-col-01',
        tenantId,
        title: 'এইচএসসি ১ম বর্ষ সমাপনী পরীক্ষা ২০২৬',
        titleEn: 'HSC 1st Year Final Exam 2026',
        type: 'FINAL',
        academicYear: year,
        startDate: `${year}-12-15`,
        endDate: `${year}-12-30`,
        status: 'ACTIVE',
        isPublished: false,
        publishedAt: null,
        description: 'একাদশ শ্রেণির সমাপনী পরীক্ষা',
      });
    }

    // 3. Alia Madrasa Seed Exams
    else if (tenantId === 'ten-alia-003') {
      this.memoryExams.push({
        id: 'ex-alia-01',
        tenantId,
        title: 'দাখিল টেস্ট ও প্রাক-নির্বাচনী পরীক্ষা ২০২৬',
        titleEn: 'Dakhil Test & Pre-Selection Examination 2026',
        type: 'TEST',
        academicYear: year,
        startDate: `${year}-12-12`,
        endDate: `${year}-12-24`,
        status: 'ACTIVE',
        isPublished: false,
        publishedAt: null,
        description: 'দাখিল ১০ম শ্রেণির টেস্ট পরীক্ষা',
      });
    }

    // 4. Qawmi Madrasa Seed Exams
    else if (tenantId === 'ten-qawmi-004') {
      this.memoryExams.push({
        id: 'ex-qwm-01',
        tenantId,
        title: 'বার্ষিক ইমতিহান ও বেফাক প্রস্তুতি পরীক্ষা ২০২৬',
        titleEn: 'Annual Imtihan & Befaq Preparatory Assessment',
        type: 'ANNUAL',
        academicYear: year,
        startDate: `${year}-12-10`,
        endDate: `${year}-12-22`,
        status: 'ACTIVE',
        isPublished: false,
        publishedAt: null,
        description: 'কওমি সকল মারহালা ও হিফজ সমাপনী ইমতিহান',
      });
    }

    // Fallback for custom or fresh tenants
    else {
      this.memoryExams.push({
        id: `ex-${Date.now()}-01`,
        tenantId,
        title: 'প্রথম সাময়িক পরীক্ষা ২০২৬',
        titleEn: '1st Terminal Examination 2026',
        type: 'TERMINAL',
        academicYear: year,
        startDate: `${year}-05-15`,
        endDate: `${year}-05-30`,
        status: 'ACTIVE',
        isPublished: false,
        publishedAt: null,
        description: 'প্রাতিষ্ঠানিক মূল্যায়ন',
      });
    }
  }

  // --- AcademicSession & ExamTerm (Session Manager - Step 36) ---

  async getAcademicSessions(tenantId) {
    await this.ensureTenantSeed(tenantId);
    return this.memoryAcademicSessions
      .filter((s) => s.tenantId === tenantId)
      .sort((a, b) => (b.isCurrent ? 1 : 0) - (a.isCurrent ? 1 : 0) || String(b.nameEn).localeCompare(String(a.nameEn)));
  }

  async createAcademicSession(tenantId, data = {}) {
    await this.ensureTenantSeed(tenantId);
    const nameEn = String(data.nameEn || '').trim();
    if (!nameEn) throw new Error('শিক্ষাবর্ষের ইংরেজি নাম (যেমন: 2026) আবশ্যক।');
    const existing = this.memoryAcademicSessions.find(
      (s) => s.tenantId === tenantId && s.nameEn.toLowerCase() === nameEn.toLowerCase()
    );
    if (existing) throw new Error(`"${nameEn}" শিক্ষাবর্ষ ইতিমধ্যে বিদ্যমান।`);

    const isCurrent = Boolean(data.isCurrent && data.isCurrent !== 'false');
    if (isCurrent) {
      this.memoryAcademicSessions.forEach((s) => {
        if (s.tenantId === tenantId) s.isCurrent = false;
      });
    }

    const record = {
      id: `ses-${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      nameEn,
      nameBn: String(data.nameBn || '').trim() || `শিক্ষাবর্ষ ${toBanglaNumber(nameEn)}`,
      nameHijri: String(data.nameHijri || '').trim() || null,
      startDate: data.startDate || `${nameEn.slice(0, 4)}-01-01`,
      endDate: data.endDate || `${nameEn.slice(0, 4)}-12-31`,
      isCurrent,
      createdAt: new Date(),
    };
    this.memoryAcademicSessions.push(record);
    return record;
  }

  async updateAcademicSession(tenantId, sessionId, data = {}) {
    await this.ensureTenantSeed(tenantId);
    const target = this.memoryAcademicSessions.find((s) => s.tenantId === tenantId && s.id === sessionId);
    if (!target) throw new Error('শিক্ষাবর্ষটি খুঁজে পাওয়া যায়নি।');
    if (data.nameEn !== undefined && String(data.nameEn).trim()) target.nameEn = String(data.nameEn).trim();
    if (data.nameBn !== undefined && String(data.nameBn).trim()) target.nameBn = String(data.nameBn).trim();
    if (data.nameHijri !== undefined) target.nameHijri = String(data.nameHijri || '').trim() || null;
    if (data.startDate !== undefined) target.startDate = data.startDate;
    if (data.endDate !== undefined) target.endDate = data.endDate;
    if (data.isCurrent !== undefined) {
      const makeCurrent = Boolean(data.isCurrent && data.isCurrent !== 'false');
      if (makeCurrent) {
        this.memoryAcademicSessions.forEach((s) => {
          if (s.tenantId === tenantId) s.isCurrent = s.id === sessionId;
        });
      }
    }
    return target;
  }

  async setCurrentAcademicSession(tenantId, sessionId) {
    await this.ensureTenantSeed(tenantId);
    const target = this.memoryAcademicSessions.find((s) => s.tenantId === tenantId && s.id === sessionId);
    if (!target) throw new Error('শিক্ষাবর্ষটি খুঁজে পাওয়া যায়নি।');
    this.memoryAcademicSessions.forEach((s) => {
      if (s.tenantId === tenantId) s.isCurrent = s.id === sessionId;
    });
    return target;
  }

  _enrichExam(tenantId, exam) {
    const sessions = this.memoryAcademicSessions.filter((s) => s.tenantId === tenantId);
    const defaultSes = sessions.find((s) => s.isCurrent) || sessions[0];
    const ses = sessions.find((s) => s.id === exam.academicSessionId) || defaultSes;
    const routineCount = this.memoryExamRoutines.filter((r) => r.tenantId === tenantId && r.examId === exam.id).length;
    const marksCount = this.memoryExamMarks.filter((m) => m.tenantId === tenantId && m.examId === exam.id).length;
    return {
      ...exam,
      academicSessionId: exam.academicSessionId || ses?.id || null,
      academicSessionName: ses ? `${ses.nameBn} (${ses.nameEn})` : String(exam.academicYear || new Date().getFullYear()),
      nameBn: exam.nameBn || exam.title,
      nameEn: exam.nameEn || exam.titleEn || exam.title,
      shortCode: exam.shortCode || (exam.type === 'ANNUAL' ? 'ANNUAL' : (exam.type === 'HALF_YEARLY' ? 'HALF-YRLY' : 'TERM')),
      examType: exam.examType || exam.type || 'TERMINAL',
      weightagePercentage: Number(exam.weightagePercentage ?? 100),
      applicableClassIds: Array.isArray(exam.applicableClassIds) ? exam.applicableClassIds : [],
      sortOrder: Number(exam.sortOrder ?? 0),
      isArchived: Boolean(exam.isArchived),
      isResultPublished: Boolean(exam.isResultPublished ?? exam.isPublished),
      routineCount,
      routineCountBn: toBanglaNumber(routineCount),
      marksCount,
    };
  }

  // --- Exam Terms CRUD ---

  async getExams(tenantId, filters = {}) {
    await this.ensureTenantSeed(tenantId);
    let list = this.memoryExams.filter((e) => e.tenantId === tenantId && e.status !== 'DELETED');

    if (!filters.includeArchived) {
      list = list.filter((e) => !e.isArchived);
    }
    if (filters.academicSessionId) {
      list = list.filter((e) => {
        const enriched = this._enrichExam(tenantId, e);
        return enriched.academicSessionId === filters.academicSessionId;
      });
    }
    if (filters.status) {
      list = list.filter((e) => e.status === filters.status);
    }
    if (filters.year) {
      list = list.filter((e) => String(e.academicYear) === String(filters.year));
    }

    return list
      .map((exam) => this._enrichExam(tenantId, exam))
      .sort((a, b) => (a.sortOrder - b.sortOrder) || new Date(a.startDate || 0) - new Date(b.startDate || 0));
  }

  async findExamById(tenantId, examId) {
    await this.ensureTenantSeed(tenantId);
    const exam = this.memoryExams.find((e) => e.tenantId === tenantId && e.id === examId && e.status !== 'DELETED');
    return exam ? this._enrichExam(tenantId, exam) : null;
  }

  async createExam(tenantId, data) {
    await this.ensureTenantSeed(tenantId);
    const id = data.id || `exam-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const sessions = await this.getAcademicSessions(tenantId);
    const targetSession = sessions.find((s) => s.id === data.academicSessionId) || sessions.find((s) => s.isCurrent) || sessions[0];
    const academicYear = parseInt(data.academicYear || targetSession?.nameEn, 10) || new Date().getFullYear();

    const nameBn = String(data.nameBn || data.title || '').trim() || 'নতুন পরীক্ষা';
    const nameEn = String(data.nameEn || data.titleEn || nameBn).trim();
    const examType = data.examType || data.type || 'TERMINAL';
    const shortCode = String(data.shortCode || '').trim().toUpperCase() || `TERM-${this.memoryExams.filter((e) => e.tenantId === tenantId).length + 1}`;
    const weightagePercentage = data.weightagePercentage !== undefined && data.weightagePercentage !== ''
      ? Number(data.weightagePercentage)
      : 100;
    let applicableClassIds = data.applicableClassIds || [];
    if (typeof applicableClassIds === 'string') {
      applicableClassIds = applicableClassIds.split(',').map((s) => s.trim()).filter(Boolean);
    }

    const newExam = {
      id,
      tenantId,
      academicSessionId: targetSession?.id || null,
      title: nameBn,
      titleEn: nameEn,
      nameBn,
      nameEn,
      shortCode,
      type: examType,
      examType,
      weightagePercentage,
      applicableClassIds: Array.isArray(applicableClassIds) ? applicableClassIds : [],
      sortOrder: data.sortOrder !== undefined ? parseInt(data.sortOrder, 10) : (this.memoryExams.filter((e) => e.tenantId === tenantId).length + 1),
      academicYear,
      startDate: data.startDate || new Date().toISOString().split('T')[0],
      endDate: data.endDate || new Date().toISOString().split('T')[0],
      status: data.status || 'UPCOMING',
      isPublished: Boolean(data.isResultPublished || data.status === 'PUBLISHED'),
      isResultPublished: Boolean(data.isResultPublished || data.status === 'PUBLISHED'),
      isArchived: false,
      publishedAt: null,
      description: data.description?.trim() || '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.memoryExams.push(newExam);
    logger.info(`Exam created: ${newExam.title} (${newExam.id}) for tenant ${tenantId}`);
    return this._enrichExam(tenantId, newExam);
  }

  async updateExam(tenantId, examId, data) {
    await this.ensureTenantSeed(tenantId);
    const exam = this.memoryExams.find((e) => e.tenantId === tenantId && e.id === examId && e.status !== 'DELETED');
    if (!exam) throw new Error('পরীক্ষার তথ্য খুঁজে পাওয়া যায়নি');

    if (data.nameBn || data.title) {
      const val = String(data.nameBn || data.title).trim();
      exam.title = val;
      exam.nameBn = val;
    }
    if (data.nameEn || data.titleEn) {
      const val = String(data.nameEn || data.titleEn).trim();
      exam.titleEn = val;
      exam.nameEn = val;
    }
    if (data.shortCode) exam.shortCode = String(data.shortCode).trim().toUpperCase();
    if (data.examType || data.type) {
      const t = data.examType || data.type;
      exam.type = t;
      exam.examType = t;
    }
    if (data.academicSessionId) exam.academicSessionId = data.academicSessionId;
    if (data.weightagePercentage !== undefined && data.weightagePercentage !== '') {
      exam.weightagePercentage = Number(data.weightagePercentage);
    }
    if (data.applicableClassIds !== undefined) {
      exam.applicableClassIds = Array.isArray(data.applicableClassIds) ? data.applicableClassIds : [];
    }
    if (data.sortOrder !== undefined) exam.sortOrder = parseInt(data.sortOrder, 10) || 0;
    if (data.academicYear !== undefined) exam.academicYear = parseInt(data.academicYear, 10) || exam.academicYear;
    if (data.startDate) exam.startDate = data.startDate;
    if (data.endDate) exam.endDate = data.endDate;
    if (data.status) {
      exam.status = data.status;
      if (data.status === 'PUBLISHED') {
        exam.isPublished = true;
        exam.isResultPublished = true;
      }
    }
    if (data.isArchived !== undefined) exam.isArchived = Boolean(data.isArchived);
    if (data.description !== undefined) exam.description = String(data.description || '').trim();

    exam.updatedAt = new Date();
    logger.info(`Exam updated: ${exam.title} (${exam.id})`);
    return this._enrichExam(tenantId, exam);
  }

  async reorderExamTerms(tenantId, orderedIds = []) {
    await this.ensureTenantSeed(tenantId);
    for (let i = 0; i < orderedIds.length; i++) {
      const exam = this.memoryExams.find((e) => e.tenantId === tenantId && e.id === orderedIds[i]);
      if (exam) exam.sortOrder = i + 1;
    }
    return this.getExams(tenantId);
  }

  async archiveExamTerm(tenantId, examId) {
    await this.ensureTenantSeed(tenantId);
    const exam = this.memoryExams.find((e) => e.tenantId === tenantId && e.id === examId && e.status !== 'DELETED');
    if (!exam) throw new Error('পরীক্ষার তথ্য খুঁজে পাওয়া যায়নি');
    exam.isArchived = !exam.isArchived;
    exam.updatedAt = new Date();
    return this._enrichExam(tenantId, exam);
  }

  async safeDeleteExamTerm(tenantId, examId) {
    const exam = await this.findExamById(tenantId, examId);
    if (!exam) throw new Error('পরীক্ষার তথ্য খুঁজে পাওয়া যায়নি');

    if (exam.marksCount > 0) {
      const err = new Error(
        `এই পরীক্ষায় (${exam.marksCount} টি) নম্বর এন্ট্রি করা রয়েছে। স্থায়ীভাবে মুছলে ফলাফল নষ্ট হতে পারে—এর পরিবর্তে এটি আর্কাইভ (Archive) করুন।`
      );
      err.code = 'HAS_MARKS';
      err.statusCode = 409;
      throw err;
    }

    const raw = this.memoryExams.find((e) => e.tenantId === tenantId && e.id === examId);
    if (raw) raw.status = 'DELETED';
    this.memoryExamRoutines = this.memoryExamRoutines.filter((r) => !(r.tenantId === tenantId && r.examId === examId));
    return { success: true, deleted: true, message: `'${exam.title}' পরীক্ষাটি স্থায়ীভাবে মুছে ফেলা হয়েছে।` };
  }

  async loadStandardPresets(tenantId, instituteType = 'KINDERGARTEN_HIGH_SCHOOL', academicSessionId = null) {
    await this.ensureTenantSeed(tenantId, instituteType);
    const presets = EXAM_PRESETS_BY_TYPE[instituteType] || EXAM_PRESETS_BY_TYPE.KINDERGARTEN_HIGH_SCHOOL;
    const sessions = await this.getAcademicSessions(tenantId);
    const targetSession = sessions.find((s) => s.id === academicSessionId) || sessions.find((s) => s.isCurrent) || sessions[0];
    const existing = await this.getExams(tenantId, { academicSessionId: targetSession?.id, includeArchived: true });

    const created = [];
    for (const p of presets) {
      const dup = existing.some(
        (e) => e.shortCode === p.shortCode || e.nameBn === p.nameBn || e.nameEn.toLowerCase() === p.nameEn.toLowerCase()
      );
      if (!dup) {
        const item = await this.createExam(tenantId, {
          ...p,
          academicSessionId: targetSession?.id,
          academicYear: targetSession?.nameEn,
        });
        created.push(item);
      }
    }
    return created;
  }

  async deleteExam(tenantId, examId) {
    const exam = await this.findExamById(tenantId, examId);
    if (!exam) throw new Error('পরীক্ষার তথ্য খুঁজে পাওয়া যায়নি');

    exam.status = 'DELETED';
    exam.updatedAt = new Date();

    // Soft delete associated routines & marks
    this.memoryExamRoutines = this.memoryExamRoutines.filter(r => !(r.tenantId === tenantId && r.examId === examId));
    this.memoryExamMarks = this.memoryExamMarks.filter(m => !(m.tenantId === tenantId && m.examId === examId));

    logger.info(`Exam deleted: ${exam.title} (${exam.id})`);
    return { success: true, deleted: true, message: `'${exam.title}' পরীক্ষাটি মুছে ফেলা হয়েছে।` };
  }

  async togglePublishExam(tenantId, examId, publishStatus = null) {
    const exam = await this.findExamById(tenantId, examId);
    if (!exam) throw new Error('পরীক্ষা খুঁজে পাওয়া যায়নি');

    const newStatus = publishStatus !== null ? Boolean(publishStatus) : !exam.isPublished;
    exam.isPublished = newStatus;
    exam.publishedAt = newStatus ? new Date() : null;
    exam.updatedAt = new Date();

    logger.info(`Exam '${exam.title}' publish status updated to: ${exam.isPublished}`);
    return {
      success: true,
      exam,
      isPublished: exam.isPublished,
      message: exam.isPublished
        ? `'${exam.title}' পরীক্ষার ফলাফল সফলভাবে প্রকাশ করা হয়েছে। শিক্ষার্থী ও অভিভাবক পোর্টালে ফলাফল উন্মুক্ত হয়েছে।`
        : `'${exam.title}' পরীক্ষার ফলাফল অপ্রকাশিত (Draft) রাখা হয়েছে।`,
    };
  }

  // --- Exam Routine Scheduler CRUD ---

  async getExamRoutines(tenantId, { examId = null, classId = null } = {}) {
    await this.ensureTenantSeed(tenantId);
    let list = this.memoryExamRoutines.filter(r => r.tenantId === tenantId);

    if (examId) {
      list = list.filter(r => r.examId === examId);
    }
    if (classId) {
      list = list.filter(r => r.classId === classId);
    }

    // Sort by examDate ascending, then startTime
    list.sort((a, b) => new Date(a.examDate) - new Date(b.examDate));
    return list;
  }

  async saveRoutineItem(tenantId, data) {
    await this.ensureTenantSeed(tenantId);
    const id = data.id || `rt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    // Existing check
    const existingIndex = this.memoryExamRoutines.findIndex(r => r.tenantId === tenantId && r.id === data.id);

    const routineItem = {
      id: existingIndex >= 0 ? this.memoryExamRoutines[existingIndex].id : id,
      tenantId,
      examId: data.examId,
      classId: data.classId,
      className: data.className || '',
      subjectId: data.subjectId,
      subjectCode: data.subjectCode || '',
      subjectName: data.subjectName || '',
      subjectNameEn: data.subjectNameEn || data.subjectName || '',
      examDate: data.examDate,
      startTime: data.startTime || '10:00 AM',
      endTime: data.endTime || '01:00 PM',
      roomNumber: data.roomNumber || 'কক্ষ নং: ২০১',
      invigilatorId: data.invigilatorId || null,
      invigilatorName: data.invigilatorName || 'নির্ধারিত শিক্ষক',
      updatedAt: new Date(),
    };

    if (existingIndex >= 0) {
      this.memoryExamRoutines[existingIndex] = { ...this.memoryExamRoutines[existingIndex], ...routineItem };
      return this.memoryExamRoutines[existingIndex];
    } else {
      routineItem.createdAt = new Date();
      this.memoryExamRoutines.push(routineItem);
      return routineItem;
    }
  }

  async deleteRoutineItem(tenantId, routineId) {
    const idx = this.memoryExamRoutines.findIndex(r => r.tenantId === tenantId && r.id === routineId);
    if (idx < 0) throw new Error('রুটিন এন্ট্রি খুঁজে পাওয়া যায়নি');

    this.memoryExamRoutines.splice(idx, 1);
    return { success: true, deleted: true, message: 'রুটিন এন্ট্রি মুছে ফেলা হয়েছে।' };
  }

  // --- Marks Entry & Automated Grading Engine ---

  /**
   * NCTB Standard Grading Scale for Bangladeshi Curriculum
   */
  calculateSubjectGrade(totalMarks, fullMarks = 100, tenantConfig = null) {
    if (fullMarks <= 0) fullMarks = 100;
    const percentage = (totalMarks / fullMarks) * 100;
    return gradingService.calculateGradeFromPercentage(percentage, tenantConfig || 'SCHOOL');
  }

  /**
   * Madrasa Marhala Divisions (Qawmi / Alia standard)
   */
  calculateMadrasaDivision(percentage, tenantConfig = null) {
    return gradingService.calculateMadrasaDivision(percentage, tenantConfig);
  }

  async getMarksForExamClass(tenantId, { examId, classId, subjectId = null }) {
    await this.ensureTenantSeed(tenantId);
    let marks = this.memoryExamMarks.filter(m => m.tenantId === tenantId && m.examId === examId && m.classId === classId);
    if (subjectId) {
      marks = marks.filter(m => m.subjectId === subjectId);
    }
    return marks;
  }

  async saveBatchMarks(tenantId, { examId, classId, subjectId, subject = null, tenantConfig = null, marksList = [] }) {
    await this.ensureTenantSeed(tenantId);

    const saved = [];

    for (const item of marksList) {
      const studentId = item.studentId;
      const evalRes = gradingService.evaluateStudentSubjectMark({
        tenantConfig,
        subject: subject || {},
        markInput: item,
      });

      const existingIdx = this.memoryExamMarks.findIndex(
        m => m.tenantId === tenantId && m.examId === examId && m.classId === classId && m.subjectId === subjectId && m.studentId === studentId
      );

      const entry = {
        id: existingIdx >= 0 ? this.memoryExamMarks[existingIdx].id : `mk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        tenantId,
        examId,
        classId,
        subjectId,
        studentId,
        cqMarks: evalRes.cqMarks,
        mcqMarks: evalRes.mcqMarks,
        practicalMarks: evalRes.practicalMarks,
        oralMarks: evalRes.oralMarks || 0,
        totalMarks: evalRes.totalMarks,
        isAbsent: evalRes.isAbsent,
        isPassed: evalRes.isPassed,
        grade: evalRes.grade,
        gpa: evalRes.gpa,
        gradeBn: evalRes.gradeBn,
        updatedAt: new Date(),
      };

      if (existingIdx >= 0) {
        this.memoryExamMarks[existingIdx] = entry;
      } else {
        entry.createdAt = new Date();
        this.memoryExamMarks.push(entry);
      }

      saved.push(entry);
    }

    logger.info(`Saved ${saved.length} marks entries for exam ${examId}, class ${classId}, subject ${subjectId}`);
    return { success: true, count: saved.length, marks: saved };
  }

  // --- Automated GPA, Tabulation Sheet & Merit List Engine ---

  /**
   * Calculates broadsheet tabulation data for the entire class
   * Implements Bangladeshi NCTB 4th subject optional bonus calculation
   * & Madrasa Marhala division logic.
   */
  async calculateClassResults(tenantId, { examId, classId, sectionId = null, instituteType = null, tenantConfig = null, gradingModeOverride = null }) {
    await this.ensureTenantSeed(tenantId);

    const _studentRepository_mod = require('./student.repository');


    const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
    const _academicRepository_mod = require('./academic.repository');

    const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
    const effectiveConfig = tenantConfig || await gradingService.getTenantExamConfig({ id: tenantId, instituteType });
    const activeGradingMode = gradingModeOverride || effectiveConfig.gradingMode || (instituteType === 'QAWMI_MADRASA' ? 'MADRASA_DIVISION' : 'GPA_LETTER');
    const evalConfig = { ...effectiveConfig, gradingMode: activeGradingMode };

    // Fetch enrolled students and subjects for this class (and optional section/department)
    const students = (studentRepository.memoryStudents || []).filter(s => {
      if (s.tenantId !== tenantId) return false;
      if (!Array.isArray(s.enrollments)) return false;
      return s.enrollments.some(e => {
        if (e.classId !== classId || e.status === 'INACTIVE') return false;
        if (sectionId && e.sectionId !== sectionId) return false;
        return true;
      });
    });

    const allSubjects = await academicRepository.getSubjects(tenantId, { classId });
    const allMarks = await this.getMarksForExamClass(tenantId, { examId, classId });
    const scheduledRoutines = await this.getExamRoutines(tenantId, { examId, classId });
    const routineSubjectIds = new Set(scheduledRoutines.map(r => r.subjectId));

    // Evaluate subjects that are scheduled in this exam routine or have marks recorded
    const relevantSubjects = allSubjects.filter(sub => {
      if (routineSubjectIds.size > 0) return routineSubjectIds.has(sub.id);
      return allMarks.some(m => m.subjectId === sub.id);
    });
    const subjects = relevantSubjects.length > 0 ? relevantSubjects : allSubjects;
    const exam = await this.findExamById(tenantId, examId);

    const isMadrasa = instituteType === 'QAWMI_MADRASA' || instituteType === 'ALIA_MADRASA';

    const broadsheet = [];
    let passedCount = 0;
    let failedCount = 0;
    let gpa5Count = 0;

    for (const student of students) {
      const activeEnrollment = student.enrollments.find(e => e.classId === classId) || student.enrollments[0];
      const rollNumber = activeEnrollment ? activeEnrollment.rollNumber : 1;

      const studentSubjectResults = [];
      let totalMarksEarned = 0;
      let totalFullMarks = 0;
      let hasFailedSubject = false;
      let compulsoryGpaSum = 0;
      let compulsoryCount = 0;
      let fourthSubjectBonus = 0;
      let fourthSubjectInfo = null;

      subjects.forEach(sub => {
        const markEntry = allMarks.find(m => m.studentId === student.id && m.subjectId === sub.id);
        const subFullMarks = sub.fullMarks || 100;
        totalFullMarks += subFullMarks;

        let totalMarks = markEntry ? markEntry.totalMarks : 0;
        let isAbsent = markEntry ? markEntry.isAbsent : false;
        let gradeInfo = isAbsent
          ? { grade: 'ABS', gpa: 0.0, gradeBn: 'অনুপস্থিত', division: 'Absent', divisionBn: 'অনুপস্থিত' }
          : this.calculateSubjectGrade(totalMarks, subFullMarks, evalConfig);

        totalMarksEarned += totalMarks;

        const isOptional = sub.type === 'OPTIONAL' || sub.isElective;

        if (isOptional) {
          fourthSubjectInfo = { ...sub, marks: totalMarks, grade: gradeInfo.grade, gpa: gradeInfo.gpa };
          // NCTB 4th subject rule: points above 2.00 are added as bonus
          fourthSubjectBonus = Math.max(0, gradeInfo.gpa - 2.0);
        } else {
          compulsoryCount++;
          compulsoryGpaSum += gradeInfo.gpa;
          if (gradeInfo.grade === 'F' || gradeInfo.grade === 'Rasib' || isAbsent) {
            hasFailedSubject = true;
          }
        }

        studentSubjectResults.push({
          subjectId: sub.id,
          code: sub.code,
          name: sub.name,
          nameBn: sub.nameBn,
          type: sub.type,
          isOptional,
          fullMarks: subFullMarks,
          cqMarks: markEntry ? markEntry.cqMarks : 0,
          mcqMarks: markEntry ? markEntry.mcqMarks : 0,
          practicalMarks: markEntry ? markEntry.practicalMarks : 0,
          oralMarks: markEntry ? (markEntry.oralMarks || 0) : 0,
          totalMarks,
          isAbsent,
          grade: gradeInfo.grade,
          gradeBn: gradeInfo.gradeBn,
          division: gradeInfo.division || null,
          divisionBn: gradeInfo.divisionBn || null,
          gpa: gradeInfo.gpa,
        });
      });

      const percentageEarned = totalFullMarks > 0 ? (totalMarksEarned / totalFullMarks) * 100 : 0;
      const madrasaDiv = this.calculateMadrasaDivision(percentageEarned, evalConfig);

      // Overall GPA / Division calculation
      let finalGpa = 0.0;
      let finalGrade = activeGradingMode === 'MADRASA_DIVISION' ? 'Rasib' : 'F';
      let finalGradeBn = activeGradingMode === 'MADRASA_DIVISION' ? 'রাসিব' : 'এফ';
      let resultStatus = 'FAILED';

      if (!hasFailedSubject && compulsoryCount > 0) {
        if (activeGradingMode === 'MADRASA_DIVISION') {
          finalGpa = madrasaDiv.gpa;
          finalGrade = madrasaDiv.division;
          finalGradeBn = madrasaDiv.divisionBn;
          resultStatus = madrasaDiv.division === 'Rasib' ? 'FAILED' : 'PASSED';
        } else {
          // Calculate GPA with 4th subject bonus
          const effectiveTotalPoints = compulsoryGpaSum + fourthSubjectBonus;
          finalGpa = Math.min(5.00, parseFloat((effectiveTotalPoints / compulsoryCount).toFixed(2)));
          resultStatus = 'PASSED';

          const scale = gradingService.getGradeScale(evalConfig);
          const matched = scale.find((b) => Number(b.gpa) <= finalGpa && b.grade !== 'F');
          finalGrade = matched ? matched.grade : 'D';
          finalGradeBn = matched ? (matched.gradeBn || matched.grade) : 'ডি';
          if (finalGpa >= 5.0) finalGrade = 'A+';
        }

        if (resultStatus === 'PASSED') {
          passedCount++;
          if (finalGpa >= 5.0) gpa5Count++;
        } else {
          failedCount++;
        }
      } else {
        resultStatus = 'FAILED';
        finalGrade = activeGradingMode === 'MADRASA_DIVISION' ? 'Rasib' : 'F';
        finalGradeBn = activeGradingMode === 'MADRASA_DIVISION' ? 'রাসিব' : 'এফ';
        finalGpa = 0.0;
        failedCount++;
      }

      broadsheet.push({
        studentId: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user.fullName,
        fullNameBn: student.user.fullNameBn || student.user.fullName,
        avatarUrl: student.user.avatarUrl,
        rollNumber,
        rollNumberBn: toBanglaNumber(rollNumber),
        sectionId: activeEnrollment ? activeEnrollment.sectionId : null,
        sectionName: activeEnrollment ? activeEnrollment.sectionName : 'A',
        subjects: studentSubjectResults,
        totalMarks: totalMarksEarned,
        totalFullMarks,
        percentage: parseFloat(percentageEarned.toFixed(2)),
        gpa: finalGpa.toFixed(2),
        gpaBn: toBanglaNumber(finalGpa.toFixed(2)),
        grade: finalGrade,
        gradeBn: finalGradeBn,
        gradingMode: activeGradingMode,
        resultStatus,
        resultStatusBn: resultStatus === 'PASSED' ? 'উত্তীর্ণ' : 'অকৃতকার্য',
        hasFailedSubject,
        madrasaDivision: madrasaDiv.division,
        madrasaDivisionBn: madrasaDiv.divisionBn,
        fourthSubjectBonus,
      });
    }

    // Sort merit positions: Passed students first, sorted by GPA descending, then total marks descending
    broadsheet.sort((a, b) => {
      if (a.resultStatus === 'PASSED' && b.resultStatus !== 'PASSED') return -1;
      if (a.resultStatus !== 'PASSED' && b.resultStatus === 'PASSED') return 1;
      if (parseFloat(b.gpa) !== parseFloat(a.gpa)) return parseFloat(b.gpa) - parseFloat(a.gpa);
      if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
      return a.rollNumber - b.rollNumber;
    });

    // Assign Merit Position
    let currentPosition = 1;
    broadsheet.forEach(item => {
      if (item.resultStatus === 'PASSED') {
        item.meritPosition = currentPosition;
        item.meritPositionBn = toBanglaNumber(currentPosition);
        currentPosition++;
      } else {
        item.meritPosition = null;
        item.meritPositionBn = '—';
      }
    });

    const totalCandidates = students.length;
    const passPercentage = totalCandidates > 0 ? parseFloat(((passedCount / totalCandidates) * 100).toFixed(1)) : 0;

    return {
      exam,
      classId,
      sectionId,
      gradingMode: activeGradingMode,
      subjects,
      broadsheet,
      stats: {
        totalCandidates,
        totalCandidatesBn: toBanglaNumber(totalCandidates),
        passedCount,
        passedCountBn: toBanglaNumber(passedCount),
        failedCount,
        failedCountBn: toBanglaNumber(failedCount),
        gpa5Count,
        gpa5CountBn: toBanglaNumber(gpa5Count),
        passPercentage,
        passPercentageBn: toBanglaNumber(passPercentage) + '%',
      },
      meritList: broadsheet.filter(s => s.resultStatus === 'PASSED'),
      failedList: broadsheet.filter(s => s.resultStatus !== 'PASSED'),
    };
  }
}

export default new ExamRepository();
