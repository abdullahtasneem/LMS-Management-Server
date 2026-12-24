/**
 * Examination Service
 * Business logic orchestration for Terms, Routines, Marks,
 * Tabulation Broadsheet, Admit Cards, Seat Planning, and Result Notifications.
 */

const _examRepository_mod = require('../repositories/exam.repository');


const examRepository = _examRepository_mod?.default || _examRepository_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _payrollRepository_mod = require('../repositories/payroll.repository');

const payrollRepository = _payrollRepository_mod?.default || _payrollRepository_mod;
const _eventDispatcher_mod = require('./eventDispatcher');

const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
const _gradingService_mod = require('./gradingService');

const gradingService = _gradingService_mod?.default || _gradingService_mod;
const { qrService, generateQRCodeDataURI } = require('./qrService');
const { toBanglaNumber, formatDate } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class ExamService {
  async getAcademicSessions(tenant) {
    return examRepository.getAcademicSessions(tenant.id);
  }

  async createAcademicSession(tenant, data) {
    return examRepository.createAcademicSession(tenant.id, data);
  }

  async updateAcademicSession(tenant, sessionId, data) {
    return examRepository.updateAcademicSession(tenant.id, sessionId, data);
  }

  async setCurrentAcademicSession(tenant, sessionId) {
    return examRepository.setCurrentAcademicSession(tenant.id, sessionId);
  }

  async getExams(tenant, filters = {}) {
    return examRepository.getExams(tenant.id, filters);
  }

  async getExamById(tenant, examId) {
    return examRepository.findExamById(tenant.id, examId);
  }

  async createExam(tenant, data) {
    return examRepository.createExam(tenant.id, data);
  }

  async updateExam(tenant, examId, data) {
    return examRepository.updateExam(tenant.id, examId, data);
  }

  async reorderExamTerms(tenant, orderedIds) {
    return examRepository.reorderExamTerms(tenant.id, orderedIds);
  }

  async archiveExamTerm(tenant, examId) {
    return examRepository.archiveExamTerm(tenant.id, examId);
  }

  async safeDeleteExamTerm(tenant, examId) {
    return examRepository.safeDeleteExamTerm(tenant.id, examId);
  }

  async loadStandardPresets(tenant, academicSessionId = null) {
    return examRepository.loadStandardPresets(tenant.id, tenant.instituteType, academicSessionId);
  }

  async deleteExam(tenant, examId) {
    return examRepository.deleteExam(tenant.id, examId);
  }

  /**
   * Combined Annual / Cumulative Tabulation & Progress Report Calculator
   * Merges marks/percentages across selected ExamTerms in an AcademicSession
   */
  async calculateCumulativeResults(tenant, { academicSessionId = null, termIds = [], classId } = {}) {
    const allExams = await examRepository.getExams(tenant.id, { academicSessionId });
    const terms = Array.isArray(termIds) && termIds.length > 0
      ? allExams.filter((e) => termIds.includes(e.id))
      : allExams;

    if (terms.length === 0) {
      return { terms: [], broadsheet: [], subjects: [], stats: {} };
    }

    const perTermResults = await Promise.all(
      terms.map((t) =>
        examRepository.calculateClassResults(tenant.id, {
          examId: t.id,
          classId,
          instituteType: tenant.instituteType,
        })
      )
    );

    const totalWeight = terms.reduce((s, t) => s + (Number(t.weightagePercentage) || 100), 0) || 100;
    const subjects = perTermResults[0]?.subjects || [];
    const studentMap = new Map();

    perTermResults.forEach((res, idx) => {
      const term = terms[idx];
      const weightRatio = (Number(term.weightagePercentage) || 100) / totalWeight;
      (res.broadsheet || []).forEach((row) => {
        if (!studentMap.has(row.studentId)) {
          studentMap.set(row.studentId, {
            studentId: row.studentId,
            studentIdCode: row.studentIdCode,
            fullName: row.fullName,
            fullNameBn: row.fullNameBn,
            rollNumber: row.rollNumber,
            rollNumberBn: row.rollNumberBn,
            sectionName: row.sectionName,
            termBreakdown: [],
            cumulativeTotalMarks: 0,
            cumulativeWeightedScore: 0,
            subjectMap: new Map(),
          });
        }
        const entry = studentMap.get(row.studentId);
        entry.termBreakdown.push({
          examId: term.id,
          shortCode: term.shortCode,
          nameBn: term.nameBn,
          nameEn: term.nameEn,
          weightagePercentage: Number(term.weightagePercentage) || 100,
          totalMarks: row.totalMarks,
          percentage: row.percentage,
          gpa: row.gpa,
          grade: row.grade,
        });
        entry.cumulativeTotalMarks += Number(row.totalMarks || 0);
        entry.cumulativeWeightedScore += Number(row.percentage || 0) * weightRatio;

        (row.subjects || []).forEach((sub) => {
          if (!entry.subjectMap.has(sub.subjectId)) {
            entry.subjectMap.set(sub.subjectId, {
              subjectId: sub.subjectId,
              subjectName: sub.subjectName,
              subjectNameBn: sub.subjectNameBn,
              termScores: [],
              weightedMarks: 0,
            });
          }
          const sm = entry.subjectMap.get(sub.subjectId);
          sm.termScores.push({
            examId: term.id,
            shortCode: term.shortCode,
            totalMarks: Number(sub.totalMarks || 0),
          });
          sm.weightedMarks += Number(sub.totalMarks || 0) * weightRatio;
        });
      });
    });

    const broadsheet = Array.from(studentMap.values()).map((st) => {
      const avgPct = Number(st.cumulativeWeightedScore.toFixed(2));
      const { grade, gpa } = examRepository.calculateSubjectGrade(avgPct, 100);
      return {
        ...st,
        subjects: Array.from(st.subjectMap.values()).map((s) => ({
          ...s,
          weightedMarks: Number(s.weightedMarks.toFixed(1)),
        })),
        percentage: avgPct,
        gpa: Number(gpa).toFixed(2),
        gpaBn: toBanglaNumber(Number(gpa).toFixed(2)),
        grade,
        resultStatus: grade === 'F' ? 'FAILED' : 'PASSED',
      };
    });

    broadsheet.sort((a, b) => parseFloat(b.gpa) - parseFloat(a.gpa) || b.percentage - a.percentage);
    broadsheet.forEach((item, i) => {
      item.meritPosition = i + 1;
      item.meritPositionBn = toBanglaNumber(i + 1);
    });

    return {
      terms,
      classId,
      subjects,
      broadsheet,
    };
  }

  async togglePublishExam(tenant, examId, publishStatus = null) {
    const result = await examRepository.togglePublishExam(tenant.id, examId, publishStatus);

    // If published, trigger event notification to parents & students
    if (result.isPublished) {
      try {
        const classes = await academicRepository.getClasses(tenant.id, tenant.instituteType);
        for (const cls of classes) {
          const classResult = await examRepository.calculateClassResults(tenant.id, {
            examId,
            classId: cls.id,
            instituteType: tenant.instituteType,
          });

          // Dispatch notification for each student
          for (const s of (classResult.broadsheet || [])) {
            const student = await studentRepository.findByIdWithDetails(tenant.id, s.studentId);
            const guardian = student?.guardians?.[0];
            const phone = guardian?.phone || student?.user?.phone;

            if (phone) {
              const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
              const reportCardUrl = `http://${tenant.subdomain}.${baseDomain}/examinations/marksheet/${s.studentId}?examId=${examId}`;

              await eventDispatcher.dispatch('exam.result_published', {
                tenantId: tenant.id,
                instituteName: tenant.name,
                studentName: s.fullName,
                studentIdCode: s.studentIdCode,
                guardianPhone: phone,
                examName: result.exam.title,
                gpa: s.gpa,
                grade: s.grade,
                reportCardUrl,
              }).catch(err => logger.warn(`Failed to dispatch exam result event for ${s.studentId}:`, err.message));
            }
          }
        }
      } catch (err) {
        logger.error('Error triggering result publication notifications:', err);
      }
    }

    return result;
  }

  // --- Routine Scheduler ---

  async getExamRoutines(tenant, { examId = null, classId = null } = {}) {
    return examRepository.getExamRoutines(tenant.id, { examId, classId });
  }

  async saveRoutineItem(tenant, data) {
    // If subjectId is given, resolve subject details
    if (data.subjectId) {
      const subject = await academicRepository.findSubjectById(tenant.id, data.subjectId);
      if (subject) {
        data.subjectCode = subject.code;
        data.subjectName = subject.nameBn || subject.name;
        data.subjectNameEn = subject.name;
      }
    }

    // If invigilatorId is given, resolve teacher name
    if (data.invigilatorId) {
      const staffList = await payrollRepository.getStaffProfiles(tenant.id);
      const teacher = staffList.find(t => t.id === data.invigilatorId);
      if (teacher) {
        data.invigilatorName = teacher.nameBn || teacher.name;
      }
    }

    return examRepository.saveRoutineItem(tenant.id, data);
  }

  async deleteRoutineItem(tenant, routineId) {
    return examRepository.deleteRoutineItem(tenant.id, routineId);
  }

  // --- Marks Entry & Tabulation ---

  async getMarksEntryData(tenant, { examId, classId, subjectId }) {
    const [exam, classes, subjects, teachers, tenantConfig] = await Promise.all([
      examRepository.findExamById(tenant.id, examId),
      academicRepository.getClasses(tenant.id, tenant.instituteType),
      academicRepository.getSubjects(tenant.id, { classId }),
      payrollRepository.getStaffProfiles(tenant.id),
      gradingService.getTenantExamConfig(tenant),
    ]);

    const targetClass = classes.find(c => c.id === classId) || classes[0];
    const targetSubject = subjects.find(s => s.id === subjectId) || subjects[0];
    const effectiveComponents = gradingService.resolveEffectiveComponents(tenantConfig, targetSubject || {});

    // Get students in this class
    const students = (studentRepository.memoryStudents || []).filter(s => {
      if (s.tenantId !== tenant.id) return false;
      return Array.isArray(s.enrollments) && s.enrollments.some(e => e.classId === targetClass?.id && e.status !== 'INACTIVE');
    });

    // Sort students by roll number
    students.sort((a, b) => {
      const rollA = a.enrollments?.[0]?.rollNumber || 1;
      const rollB = b.enrollments?.[0]?.rollNumber || 1;
      return rollA - rollB;
    });

    // Existing marks
    const existingMarks = targetSubject && targetClass
      ? await examRepository.getMarksForExamClass(tenant.id, {
          examId,
          classId: targetClass.id,
          subjectId: targetSubject.id,
        })
      : [];

    const studentsWithMarks = students.map(st => {
      const mark = existingMarks.find(m => m.studentId === st.id);
      const enrollment = st.enrollments?.[0];
      return {
        studentId: st.id,
        studentIdCode: st.studentIdCode,
        fullName: st.user?.fullName || '—',
        fullNameBn: st.user?.fullNameBn || st.user?.fullName || '—',
        avatarUrl: st.user?.avatarUrl || null,
        rollNumber: enrollment ? enrollment.rollNumber : 1,
        rollNumberBn: enrollment ? toBanglaNumber(enrollment.rollNumber) : '১',
        cqMarks: mark ? mark.cqMarks : 0,
        mcqMarks: mark ? mark.mcqMarks : 0,
        practicalMarks: mark ? mark.practicalMarks : 0,
        oralMarks: mark ? (mark.oralMarks || 0) : 0,
        totalMarks: mark ? mark.totalMarks : 0,
        isAbsent: mark ? Boolean(mark.isAbsent) : false,
        grade: mark ? mark.grade : '—',
        gpa: mark ? mark.gpa : 0.0,
      };
    });

    return {
      exam,
      classes,
      targetClass,
      subjects,
      targetSubject,
      teachers,
      tenantConfig,
      effectiveComponents,
      students: studentsWithMarks,
    };
  }

  async saveBatchMarks(tenant, { examId, classId, subjectId, marksList }) {
    const [subject, tenantConfig] = await Promise.all([
      academicRepository.findSubjectById(tenant.id, subjectId),
      gradingService.getTenantExamConfig(tenant),
    ]);
    return examRepository.saveBatchMarks(tenant.id, { examId, classId, subjectId, subject, tenantConfig, marksList });
  }

  async getTabulationData(tenant, { examId, classId, sectionId = null, gradingModeOverride = null }) {
    const tenantConfig = await gradingService.getTenantExamConfig(tenant);
    const res = await examRepository.calculateClassResults(tenant.id, {
      examId,
      classId,
      sectionId,
      instituteType: tenant.instituteType,
      tenantConfig,
      gradingModeOverride,
    });
    return { ...res, tenantConfig };
  }

  async getStudentMarksheet(tenant, { examId, studentId }) {
    const student = await studentRepository.findByIdWithDetails(tenant.id, studentId);
    if (!student) throw new Error('শিক্ষার্থী খুঁজে পাওয়া যায়নি');

    const activeEnrollment = student.enrollments?.[0];
    const classId = activeEnrollment ? activeEnrollment.classId : null;

    if (!classId) throw new Error('শিক্ষার্থীর শ্রেণি তথ্য পাওয়া যায়নি');

    const tenantConfig = await gradingService.getTenantExamConfig(tenant);
    const classResults = await examRepository.calculateClassResults(tenant.id, {
      examId,
      classId,
      instituteType: tenant.instituteType,
      tenantConfig,
    });

    const marksheetItem = classResults.broadsheet.find(s => s.studentId === studentId);
    if (!marksheetItem) throw new Error('এই পরীক্ষার ফলাফল এখনও প্রস্তুত হয়নি');

    const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
    const verifyUrl = `http://${tenant.subdomain}.${baseDomain}/verify/student/${student.id}`;
    const qrCodeDataURI = generateQRCodeDataURI(verifyUrl, { size: 140 });

    return {
      tenant,
      exam: classResults.exam,
      tenantConfig: await gradingService.getTenantExamConfig(tenant),
      student: {
        id: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user?.fullName || '—',
        fullNameBn: student.user?.fullNameBn || student.user?.fullName || '—',
        avatarUrl: student.user?.avatarUrl || null,
        className: activeEnrollment.className || 'Class 10',
        classNameBn: activeEnrollment.classNameBn || 'দশম শ্রেণি',
        sectionName: activeEnrollment.sectionName || 'A',
        rollNumber: marksheetItem.rollNumber,
        rollNumberBn: marksheetItem.rollNumberBn,
      },
      results: marksheetItem,
      qrCodeDataURI,
      verifyUrl,
    };
  }

  // --- Bulk Admit Cards, Seat Plan & Hall Attendance Generator ---

  async getBulkAdmitCards(tenant, { examId, classId }, req = null) {
    const exam = await examRepository.findExamById(tenant.id, examId);
    if (!exam) throw new Error('পরীক্ষা খুঁজে পাওয়া যায়নি');

    const classes = await academicRepository.getClasses(tenant.id, tenant.instituteType);
    const targetClass = classes.find(c => c.id === classId) || classes[0];

    const routines = await examRepository.getExamRoutines(tenant.id, {
      examId,
      classId: targetClass.id,
    });

    const students = (studentRepository.memoryStudents || []).filter(s => {
      if (s.tenantId !== tenant.id) return false;
      return Array.isArray(s.enrollments) && s.enrollments.some(e => e.classId === targetClass.id && e.status !== 'INACTIVE');
    });

    students.sort((a, b) => {
      const rollA = a.enrollments?.[0]?.rollNumber || 1;
      const rollB = b.enrollments?.[0]?.rollNumber || 1;
      return rollA - rollB;
    });

    const admitCards = await Promise.all(students.map(async st => {
      const enrollment = st.enrollments?.[0];
      const guardian = st.guardians?.[0];
      const qrResult = await qrService.generateAdmitCardQR(st, exam, tenant, req);

      return {
        student: {
          id: st.id,
          studentIdCode: st.studentIdCode,
          fullName: st.user?.fullName || '—',
          fullNameBn: st.user?.fullNameBn || st.user?.fullName || '—',
          avatarUrl: st.user?.avatarUrl || null,
          className: targetClass.nameBn || targetClass.name,
          sectionName: enrollment ? enrollment.sectionName : 'A',
          rollNumber: enrollment ? enrollment.rollNumber : 1,
          rollNumberBn: enrollment ? toBanglaNumber(enrollment.rollNumber) : '১',
          fatherName: guardian ? guardian.fatherNameBn || guardian.fatherName : 'N/A',
        },
        qrCodeDataURI: qrResult.qrCodeDataURI,
        verifyUrl: qrResult.verifyUrl,
      };
    }));

    return {
      tenant,
      exam,
      targetClass,
      routines,
      admitCards,
    };
  }

  async getSeatPlanData(tenant, { examId, classId, roomNumbers = ['কক্ষ নং: ২০৪', 'কক্ষ নং: ২০৫'], studentsPerBench = 2 }) {
    const exam = await examRepository.findExamById(tenant.id, examId);
    const classes = await academicRepository.getClasses(tenant.id, tenant.instituteType);
    const targetClass = classes.find(c => c.id === classId) || classes[0];

    const students = (studentRepository.memoryStudents || []).filter(s => {
      if (s.tenantId !== tenant.id) return false;
      return Array.isArray(s.enrollments) && s.enrollments.some(e => e.classId === targetClass.id && e.status !== 'INACTIVE');
    });

    students.sort((a, b) => {
      const rollA = a.enrollments?.[0]?.rollNumber || 1;
      const rollB = b.enrollments?.[0]?.rollNumber || 1;
      return rollA - rollB;
    });

    const seatCards = [];
    let benchNumber = 1;
    let roomIdx = 0;
    const perRoomLimit = Math.ceil(students.length / roomNumbers.length) || 20;

    for (let i = 0; i < students.length; i += studentsPerBench) {
      const benchStudents = students.slice(i, i + studentsPerBench);
      const currentRoom = roomNumbers[roomIdx % roomNumbers.length];

      seatCards.push({
        roomNumber: currentRoom,
        benchNumber,
        benchNumberBn: toBanglaNumber(benchNumber),
        className: targetClass.nameBn || targetClass.name,
        students: benchStudents.map(st => {
          const en = st.enrollments?.[0];
          return {
            id: st.id,
            roll: en ? en.rollNumber : 1,
            rollBn: en ? toBanglaNumber(en.rollNumber) : '১',
            studentIdCode: st.studentIdCode,
            name: st.user?.fullNameBn || st.user?.fullName || '—',
          };
        }),
      });

      benchNumber++;
      if (i > 0 && i % perRoomLimit === 0) {
        roomIdx++;
      }
    }

    return {
      tenant,
      exam,
      targetClass,
      seatCards,
    };
  }

  async getHallAttendanceSheet(tenant, { examId, classId }) {
    const exam = await examRepository.findExamById(tenant.id, examId);
    const classes = await academicRepository.getClasses(tenant.id, tenant.instituteType);
    const targetClass = classes.find(c => c.id === classId) || classes[0];

    const routines = await examRepository.getExamRoutines(tenant.id, {
      examId,
      classId: targetClass.id,
    });

    const students = (studentRepository.memoryStudents || []).filter(s => {
      if (s.tenantId !== tenant.id) return false;
      return Array.isArray(s.enrollments) && s.enrollments.some(e => e.classId === targetClass.id && e.status !== 'INACTIVE');
    });

    students.sort((a, b) => {
      const rollA = a.enrollments?.[0]?.rollNumber || 1;
      const rollB = b.enrollments?.[0]?.rollNumber || 1;
      return rollA - rollB;
    });

    const candidates = students.map(st => {
      const en = st.enrollments?.[0];
      return {
        id: st.id,
        rollNumber: en ? en.rollNumber : 1,
        rollNumberBn: en ? toBanglaNumber(en.rollNumber) : '১',
        studentIdCode: st.studentIdCode,
        fullName: st.user?.fullName || '—',
        fullNameBn: st.user?.fullNameBn || st.user?.fullName || '—',
        avatarUrl: st.user?.avatarUrl || null,
        sectionName: en ? en.sectionName : 'A',
      };
    });

    return {
      tenant,
      exam,
      targetClass,
      routines,
      candidates,
    };
  }
}

export default new ExamService();
