/**
 * Examination Repository
 * Manages Exam Terms, Routine Scheduler, Marks Entry, GPA Engine,
 * Tabulation Broadsheet, and Seat Planning.
 */

const { prisma } = require('../config/database');
const { toBanglaNumber } = require('../utils/helpers');
const logger = require('../utils/logger');

class ExamRepository {
  constructor() {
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

  // --- Exam Terms CRUD ---

  async getExams(tenantId, filters = {}) {
    await this.ensureTenantSeed(tenantId);
    let list = this.memoryExams.filter(e => e.tenantId === tenantId && e.status !== 'DELETED');

    if (filters.status) {
      list = list.filter(e => e.status === filters.status);
    }
    if (filters.year) {
      list = list.filter(e => String(e.academicYear) === String(filters.year));
    }

    // Enrich with routine count and live candidates count
    return list.map(exam => {
      const routineCount = this.memoryExamRoutines.filter(r => r.tenantId === tenantId && r.examId === exam.id).length;
      return {
        ...exam,
        routineCount,
        routineCountBn: toBanglaNumber(routineCount),
      };
    });
  }

  async findExamById(tenantId, examId) {
    await this.ensureTenantSeed(tenantId);
    return this.memoryExams.find(e => e.tenantId === tenantId && e.id === examId && e.status !== 'DELETED') || null;
  }

  async createExam(tenantId, data) {
    await this.ensureTenantSeed(tenantId);
    const id = data.id || `exam-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const academicYear = parseInt(data.academicYear, 10) || new Date().getFullYear();

    const newExam = {
      id,
      tenantId,
      title: data.title?.trim() || 'নতুন পরীক্ষা',
      titleEn: data.titleEn?.trim() || data.title?.trim() || 'New Exam',
      type: data.type || 'TERMINAL', // TERMINAL, HALF_YEARLY, ANNUAL, TEST, PRE_TEST
      academicYear,
      startDate: data.startDate || new Date().toISOString().split('T')[0],
      endDate: data.endDate || new Date().toISOString().split('T')[0],
      status: data.status || 'ACTIVE',
      isPublished: false,
      publishedAt: null,
      description: data.description?.trim() || '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.memoryExams.push(newExam);
    logger.info(`Exam created: ${newExam.title} (${newExam.id}) for tenant ${tenantId}`);
    return newExam;
  }

  async updateExam(tenantId, examId, data) {
    const exam = await this.findExamById(tenantId, examId);
    if (!exam) throw new Error('পরীক্ষার তথ্য খুঁজে পাওয়া যায়নি');

    if (data.title) exam.title = data.title.trim();
    if (data.titleEn) exam.titleEn = data.titleEn.trim();
    if (data.type) exam.type = data.type;
    if (data.academicYear !== undefined) exam.academicYear = parseInt(data.academicYear, 10) || exam.academicYear;
    if (data.startDate) exam.startDate = data.startDate;
    if (data.endDate) exam.endDate = data.endDate;
    if (data.status) exam.status = data.status;
    if (data.description !== undefined) exam.description = data.description.trim();

    exam.updatedAt = new Date();
    logger.info(`Exam updated: ${exam.title} (${exam.id})`);
    return exam;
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
  calculateSubjectGrade(totalMarks, fullMarks = 100) {
    if (fullMarks <= 0) fullMarks = 100;
    const percentage = (totalMarks / fullMarks) * 100;

    if (percentage >= 80) return { grade: 'A+', gpa: 5.0, gradeBn: 'এ+', remarks: 'Outstanding' };
    if (percentage >= 70) return { grade: 'A', gpa: 4.0, gradeBn: 'এ', remarks: 'Excellent' };
    if (percentage >= 60) return { grade: 'A-', gpa: 3.5, gradeBn: 'এ-', remarks: 'Very Good' };
    if (percentage >= 50) return { grade: 'B', gpa: 3.0, gradeBn: 'বি', remarks: 'Good' };
    if (percentage >= 40) return { grade: 'C', gpa: 2.0, gradeBn: 'সি', remarks: 'Satisfactory' };
    if (percentage >= 33) return { grade: 'D', gpa: 1.0, gradeBn: 'ডি', remarks: 'Pass' };
    return { grade: 'F', gpa: 0.0, gradeBn: 'এফ', remarks: 'Fail' };
  }

  /**
   * Madrasa Marhala Divisions (Qawmi / Alia standard)
   */
  calculateMadrasaDivision(percentage) {
    if (percentage >= 80) return { division: 'Mumtaz', divisionBn: 'মুমতাজ (১ম বিভাগ স্টার)', grade: 'A+', gpa: 5.0 };
    if (percentage >= 65) return { division: 'Jayyid Jiddan', divisionBn: 'জায়্যিদ জিদ্দান (১ম বিভাগ)', grade: 'A', gpa: 4.0 };
    if (percentage >= 50) return { division: 'Jayyid', divisionBn: 'জায়্যিদ (২য় বিভাগ)', grade: 'B', gpa: 3.0 };
    if (percentage >= 33) return { division: 'Maqbool', divisionBn: 'মাকবুল (উত্তীর্ণ/৩য় বিভাগ)', grade: 'D', gpa: 1.0 };
    return { division: 'Rasib', divisionBn: 'রাসিব (অনুত্তীর্ণ)', grade: 'F', gpa: 0.0 };
  }

  async getMarksForExamClass(tenantId, { examId, classId, subjectId = null }) {
    await this.ensureTenantSeed(tenantId);
    let marks = this.memoryExamMarks.filter(m => m.tenantId === tenantId && m.examId === examId && m.classId === classId);
    if (subjectId) {
      marks = marks.filter(m => m.subjectId === subjectId);
    }
    return marks;
  }

  async saveBatchMarks(tenantId, { examId, classId, subjectId, subject = null, marksList = [] }) {
    await this.ensureTenantSeed(tenantId);

    const fullMarks = subject ? Number(subject.fullMarks) || 100 : 100;
    const maxCq = subject ? Number(subject.cqMarks) || 100 : 100;
    const maxMcq = subject ? Number(subject.mcqMarks) || 100 : 100;
    const maxPractical = subject ? Number(subject.practicalMarks) || 100 : 100;

    const saved = [];

    for (const item of marksList) {
      const studentId = item.studentId;
      const isAbsent = Boolean(item.isAbsent);

      let cq = isAbsent ? 0 : Math.min(maxCq, Math.max(0, parseFloat(item.cqMarks) || 0));
      let mcq = isAbsent ? 0 : Math.min(maxMcq, Math.max(0, parseFloat(item.mcqMarks) || 0));
      let practical = isAbsent ? 0 : Math.min(maxPractical, Math.max(0, parseFloat(item.practicalMarks) || 0));

      const totalMarks = isAbsent ? 0 : (cq + mcq + practical);
      const gradeResult = isAbsent
        ? { grade: 'ABS', gpa: 0.0, gradeBn: 'অনুপস্থিত' }
        : this.calculateSubjectGrade(totalMarks, fullMarks);

      // Existing check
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
        cqMarks: cq,
        mcqMarks: mcq,
        practicalMarks: practical,
        totalMarks,
        isAbsent,
        grade: gradeResult.grade,
        gpa: gradeResult.gpa,
        gradeBn: gradeResult.gradeBn,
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
  async calculateClassResults(tenantId, { examId, classId, instituteType = null }) {
    await this.ensureTenantSeed(tenantId);

    const studentRepository = require('./student.repository');
    const academicRepository = require('./academic.repository');

    // Fetch enrolled students and subjects for this class
    const students = (studentRepository.memoryStudents || []).filter(s => {
      if (s.tenantId !== tenantId) return false;
      return Array.isArray(s.enrollments) && s.enrollments.some(e => e.classId === classId && e.status !== 'INACTIVE');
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
          ? { grade: 'ABS', gpa: 0.0, gradeBn: 'অনুপস্থিত' }
          : this.calculateSubjectGrade(totalMarks, subFullMarks);

        totalMarksEarned += totalMarks;

        const isOptional = sub.type === 'OPTIONAL' || sub.isElective;

        if (isOptional) {
          fourthSubjectInfo = { ...sub, marks: totalMarks, grade: gradeInfo.grade, gpa: gradeInfo.gpa };
          // NCTB 4th subject rule: points above 2.00 are added as bonus
          fourthSubjectBonus = Math.max(0, gradeInfo.gpa - 2.0);
        } else {
          compulsoryCount++;
          compulsoryGpaSum += gradeInfo.gpa;
          if (gradeInfo.grade === 'F' || isAbsent) {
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
          totalMarks,
          isAbsent,
          grade: gradeInfo.grade,
          gpa: gradeInfo.gpa,
        });
      });

      // Overall GPA calculation
      let finalGpa = 0.0;
      let finalGrade = 'F';
      let resultStatus = 'FAIL';

      if (!hasFailedSubject && compulsoryCount > 0) {
        // Calculate GPA with 4th subject bonus
        const effectiveTotalPoints = compulsoryGpaSum + fourthSubjectBonus;
        finalGpa = Math.min(5.00, parseFloat((effectiveTotalPoints / compulsoryCount).toFixed(2)));
        resultStatus = 'PASSED';

        if (finalGpa >= 5.0) finalGrade = 'A+';
        else if (finalGpa >= 4.0) finalGrade = 'A';
        else if (finalGpa >= 3.5) finalGrade = 'A-';
        else if (finalGpa >= 3.0) finalGrade = 'B';
        else if (finalGpa >= 2.0) finalGrade = 'C';
        else if (finalGpa >= 1.0) finalGrade = 'D';
        else finalGrade = 'F';

        passedCount++;
        if (finalGpa >= 5.0) gpa5Count++;
      } else {
        resultStatus = 'FAILED';
        finalGrade = 'F';
        finalGpa = 0.0;
        failedCount++;
      }

      // Madrasa Division calculation
      const percentageEarned = totalFullMarks > 0 ? (totalMarksEarned / totalFullMarks) * 100 : 0;
      const madrasaDiv = this.calculateMadrasaDivision(percentageEarned);

      broadsheet.push({
        studentId: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user.fullName,
        fullNameBn: student.user.fullNameBn || student.user.fullName,
        avatarUrl: student.user.avatarUrl,
        rollNumber,
        rollNumberBn: toBanglaNumber(rollNumber),
        sectionName: activeEnrollment ? activeEnrollment.sectionName : 'A',
        subjects: studentSubjectResults,
        totalMarks: totalMarksEarned,
        totalFullMarks,
        percentage: parseFloat(percentageEarned.toFixed(2)),
        gpa: finalGpa.toFixed(2),
        gpaBn: toBanglaNumber(finalGpa.toFixed(2)),
        grade: finalGrade,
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

module.exports = new ExamRepository();
