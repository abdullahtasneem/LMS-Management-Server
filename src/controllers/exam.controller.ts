/**
 * Examination Controller
 * Manages HTTP and API interactions for Exam Terms, Routines,
 * Admit Cards, Seat Plans, Marks Entry, Tabulation, and Marksheets.
 */

const _examService_mod = require('../services/exam.service');


const examService = _examService_mod?.default || _examService_mod;
const _academicService_mod = require('../services/academic.service');

const academicService = _academicService_mod?.default || _academicService_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _gradingService_mod = require('../services/gradingService');

const gradingService = _gradingService_mod?.default || _gradingService_mod;
const _documentSettingsRepository_mod = require('../repositories/documentSettings.repository');

const documentSettingsRepository = _documentSettingsRepository_mod?.default || _documentSettingsRepository_mod;
const { generateQRCodeDataURI } = require('../services/qrService');
const { toBanglaNumber, formatDate } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;
const _seatPlanService_mod = require('../services/seatPlan.service');

const seatPlanService = _seatPlanService_mod?.default || _seatPlanService_mod;
const _hrRepo_mod = require('../repositories/hr.repository');

const hrRepo = _hrRepo_mod?.default || _hrRepo_mod;
const { getGuardianStudents, isStudentOwnedByGuardian } = require('../services/guardianScope.service');

function wantsJson(req) {
  if (req.query.format === 'json' || req.xhr) return true;
  const accept = req.headers.accept || '';
  return accept.includes('application/json') && !accept.includes('text/html');
}

class ExamController {
  // =========================================================================
  // 0. ACADEMIC YEAR & EXAM SESSION / TERM MANAGER (STEP 36)
  // =========================================================================

  async sessionsPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const includeArchived = req.query.includeArchived === 'true';
      const [academicSessions, classes] = await Promise.all([
        examService.getAcademicSessions(tenant),
        academicService.getClasses(tenant.id, tenant.instituteType),
      ]);
      const activeSessionId = req.query.academicSessionId || academicSessions.find((s) => s.isCurrent)?.id || academicSessions[0]?.id;
      const examTerms = await examService.getExams(tenant, {
        academicSessionId: activeSessionId,
        includeArchived,
      });

      if (wantsJson(req)) {
        return res.json({ success: true, academicSessions, activeSessionId, examTerms, classes });
      }

      return res.render('examinations/sessions', {
        layout: 'layouts/main',
        title: `শিক্ষাবর্ষ ও পরীক্ষার সেশন ম্যানেজার - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'exam-sessions',
        tenant,
        academicSessions,
        activeSessionId,
        examTerms,
        classes,
        includeArchived,
        toBanglaNumber,
        formatDate,
      });
    } catch (error) {
      logger.error('Error loading exam sessions:', error);
      next(error);
    }
  }

  async createAcademicSession(req, res, next) {
    try {
      const session = await examService.createAcademicSession(req.tenant, req.body);
      if (wantsJson(req)) return res.status(201).json({ success: true, session });
      return res.redirect('/admin/exams/sessions');
    } catch (error) {
      if (wantsJson(req)) return res.status(400).json({ success: false, message: error.message });
      next(error);
    }
  }

  async updateAcademicSession(req, res, next) {
    try {
      const session = await examService.updateAcademicSession(req.tenant, req.params.id, req.body);
      if (wantsJson(req)) return res.json({ success: true, session });
      return res.redirect('/admin/exams/sessions');
    } catch (error) {
      if (wantsJson(req)) return res.status(400).json({ success: false, message: error.message });
      next(error);
    }
  }

  async setCurrentAcademicSession(req, res, next) {
    try {
      const session = await examService.setCurrentAcademicSession(req.tenant, req.params.id);
      if (wantsJson(req)) return res.json({ success: true, session });
      return res.redirect('/admin/exams/sessions');
    } catch (error) {
      if (wantsJson(req)) return res.status(400).json({ success: false, message: error.message });
      next(error);
    }
  }

  async loadStandardPresets(req, res, next) {
    try {
      const created = await examService.loadStandardPresets(req.tenant, req.body?.academicSessionId || null);
      if (wantsJson(req)) return res.json({ success: true, createdCount: created.length, created });
      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: `${created.length} টি স্ট্যান্ডার্ড পরীক্ষার সেশন যুক্ত করা হয়েছে।`,
        };
      }
      return res.redirect('/admin/exams/sessions');
    } catch (error) {
      if (wantsJson(req)) return res.status(400).json({ success: false, message: error.message });
      next(error);
    }
  }

  async reorderExamTerms(req, res, next) {
    try {
      const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
      const terms = await examService.reorderExamTerms(req.tenant, orderedIds);
      return res.json({ success: true, examTerms: terms });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async archiveExamTerm(req, res, next) {
    try {
      const exam = await examService.archiveExamTerm(req.tenant, req.params.id);
      if (wantsJson(req)) return res.json({ success: true, exam });
      return res.redirect('/admin/exams/sessions');
    } catch (error) {
      if (wantsJson(req)) return res.status(400).json({ success: false, message: error.message });
      next(error);
    }
  }

  async safeDeleteExamTerm(req, res, next) {
    try {
      const result = await examService.safeDeleteExamTerm(req.tenant, req.params.id);
      return res.json(result);
    } catch (error) {
      return res.status(error.statusCode || 400).json({
        success: false,
        code: error.code || 'DELETE_FAILED',
        canArchive: error.code === 'HAS_MARKS',
        message: error.message,
      });
    }
  }

  async cumulativeTabulation(req, res, next) {
    try {
      const tenant = req.tenant;
      const { academicSessionId, classId, termIds } = req.query;
      const [academicSessions, classes] = await Promise.all([
        examService.getAcademicSessions(tenant),
        academicService.getClasses(tenant.id, tenant.instituteType),
      ]);
      const activeSessionId = academicSessionId || academicSessions.find((s) => s.isCurrent)?.id || academicSessions[0]?.id;
      const activeClassId = classId || classes[0]?.id;
      const targetClass = classes.find((c) => c.id === activeClassId);
      const parsedTermIds = termIds ? String(termIds).split(',').map((s) => s.trim()).filter(Boolean) : [];

      const cumulative = await examService.calculateCumulativeResults(tenant, {
        academicSessionId: activeSessionId,
        termIds: parsedTermIds,
        classId: activeClassId,
      });

      if (wantsJson(req)) {
        return res.json({ success: true, academicSessions, activeSessionId, classes, targetClass, ...cumulative });
      }

      return res.render('examinations/cumulative-tabulation', {
        layout: 'layouts/print',
        title: `সমন্বিত বার্ষিক অগ্রগতি প্রতিবেদন (Cumulative Progress Report) - ${tenant.nameBn || tenant.name}`,
        tenant,
        academicSessions,
        activeSessionId,
        classes,
        targetClass,
        ...cumulative,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error generating cumulative tabulation:', error);
      next(error);
    }
  }

  async examSettingsPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const [config, subjects] = await Promise.all([
        gradingService.getTenantExamConfig(tenant),
        academicService.getSubjects(tenant.id, {}),
      ]);

      if (wantsJson(req)) {
        return res.json({ success: true, config, subjects });
      }

      return res.render('examinations/settings', {
        layout: 'layouts/main',
        title: `পরীক্ষার নম্বর ও গ্রেডিং কনফিগারেশন - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'exam-settings',
        tenant,
        config,
        subjects,
      });
    } catch (error) {
      logger.error('Error loading exam settings:', error);
      next(error);
    }
  }

  async saveExamSettings(req, res, next) {
    try {
      const config = await gradingService.saveTenantExamConfig(req.tenant, req.body);
      if (wantsJson(req)) {
        return res.json({ success: true, config, message: 'পরীক্ষার নম্বর কনফিগারেশন সংরক্ষিত হয়েছে।' });
      }
      if (req.session) {
        req.session.flash = { type: 'success', message: 'পরীক্ষার নম্বর কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে।' };
      }
      return res.redirect('/admin/exams/settings');
    } catch (error) {
      if (wantsJson(req)) return res.status(400).json({ success: false, message: error.message });
      next(error);
    }
  }

  async updateSubjectComponents(req, res) {
    try {
      const tenantId = req.tenant.id;
      const subject = await academicRepository.findSubjectById(tenantId, req.params.subjectId);
      if (!subject) {
        return res.status(404).json({ success: false, message: 'বিষয়টি খুঁজে পাওয়া যায়নি।' });
      }
      const b = req.body || {};
      const toBool = (v, fb) => (v === undefined ? fb : (v === true || v === 'true' || v === 'on' || v === '1'));
      subject.hasCq = toBool(b.hasCq, subject.hasCq);
      subject.cqFullMarks = b.cqFullMarks !== undefined ? Number(b.cqFullMarks) : (subject.cqFullMarks ?? subject.cqMarks ?? 70);
      subject.cqPassMarks = b.cqPassMarks !== undefined ? Number(b.cqPassMarks) : (subject.cqPassMarks ?? 23);
      subject.cqMarks = subject.hasCq ? subject.cqFullMarks : 0;

      subject.hasMcq = toBool(b.hasMcq, subject.hasMcq);
      subject.mcqFullMarks = b.mcqFullMarks !== undefined ? Number(b.mcqFullMarks) : (subject.mcqFullMarks ?? subject.mcqMarks ?? 30);
      subject.mcqPassMarks = b.mcqPassMarks !== undefined ? Number(b.mcqPassMarks) : (subject.mcqPassMarks ?? 10);
      subject.mcqMarks = subject.hasMcq ? subject.mcqFullMarks : 0;

      subject.hasPractical = toBool(b.hasPractical, subject.hasPractical);
      subject.practicalFullMarks = b.practicalFullMarks !== undefined ? Number(b.practicalFullMarks) : (subject.practicalFullMarks ?? subject.practicalMarks ?? 0);
      subject.practicalPassMarks = b.practicalPassMarks !== undefined ? Number(b.practicalPassMarks) : (subject.practicalPassMarks ?? 0);
      subject.practicalMarks = subject.hasPractical ? subject.practicalFullMarks : 0;

      subject.hasOralOrCt = toBool(b.hasOralOrCt, subject.hasOralOrCt);
      subject.oralFullMarks = b.oralFullMarks !== undefined ? Number(b.oralFullMarks) : (subject.oralFullMarks ?? 0);
      subject.oralPassMarks = b.oralPassMarks !== undefined ? Number(b.oralPassMarks) : (subject.oralPassMarks ?? 0);

      if (b.fullMarks !== undefined) subject.fullMarks = Number(b.fullMarks);
      if (b.passMarks !== undefined) subject.passMarks = Number(b.passMarks);

      return res.json({ success: true, subject, message: 'বিষয়ের নম্বর বিভাজন সফলভাবে আপডেট হয়েছে।' });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  /**
   * Main Examination Dashboard & Terms Manager
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const role = String(req.user?.role || '').toUpperCase();

      // Dedicated Read-Only Parent/Guardian Result View
      if (role === 'PARENT' || role === 'GUARDIAN') {
        const [linkedStudents, allExams] = await Promise.all([
          getGuardianStudents(req.user, tenant.id),
          examService.getExams(tenant, req.query),
        ]);
        const publishedExams = (allExams || []).filter((e) => e.isPublished === true);
        const childrenResults = [];

        for (const stu of linkedStudents) {
          const publishedResults = [];
          for (const ex of publishedExams) {
            try {
              const ms = await examService.getStudentMarksheet(tenant, { examId: ex.id, studentId: stu.id });
              publishedResults.push({
                exam: ex,
                totalMarks: ms.summary?.totalMarksObtained ?? ms.totalMarks ?? 0,
                gpa: ms.summary?.gpa ?? ms.gpa ?? '-',
                grade: ms.summary?.grade ?? ms.grade ?? '-',
              });
            } catch (_) {
              publishedResults.push({ exam: ex, totalMarks: 0, gpa: '-', grade: '-' });
            }
          }
          childrenResults.push({ student: stu, publishedResults });
        }

        if (wantsJson(req)) {
          return res.json({ success: true, readOnly: true, childrenResults });
        }

        return res.render('examinations/parent-results', {
          layout: 'layouts/main',
          title: `${res.locals.__('nav.examinations')} - ${tenant.name}`,
          childrenResults,
          toBanglaNumber,
          formatDate,
        });
      }

      const [exams, classes] = await Promise.all([
        examService.getExams(tenant, req.query),
        academicService.getClasses(tenant.id, tenant.instituteType),
      ]);

      if (wantsJson(req)) {
        return res.json({ success: true, exams, classes });
      }

      res.render('examinations/index', {
        layout: 'layouts/main',
        title: `${res.locals.__('nav.examinations')} - ${tenant.name}`,
        exams,
        classes,
        toBanglaNumber,
        formatDate,
      });
    } catch (error) {
      logger.error('Error loading examinations index:', error);
      next(error);
    }
  }

  async createExam(req, res, next) {
    try {
      const tenant = req.tenant;
      const newExam = await examService.createExam(tenant, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({
          success: true,
          exam: newExam,
          message: `'${newExam.title}' পরীক্ষা সফলভাবে তৈরি হয়েছে।`,
        });
      }

      req.session = req.session || {};
      req.session.flash = { type: 'success', message: `'${newExam.title}' পরীক্ষা সফলভাবে তৈরি হয়েছে।` };
      return res.redirect('/examinations');
    } catch (error) {
      logger.error('Error creating exam:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async updateExam(req, res, next) {
    try {
      const tenant = req.tenant;
      const examId = req.params.id;
      const updated = await examService.updateExam(tenant, examId, req.body);

      return res.json({
        success: true,
        exam: updated,
        message: `'${updated.title}' পরীক্ষার তথ্য সফলভাবে আপডেট হয়েছে।`,
      });
    } catch (error) {
      logger.error('Error updating exam:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteExam(req, res, next) {
    try {
      const tenant = req.tenant;
      const examId = req.params.id;
      const result = await examService.deleteExam(tenant, examId);
      return res.json(result);
    } catch (error) {
      logger.error('Error deleting exam:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async togglePublish(req, res, next) {
    try {
      const tenant = req.tenant;
      const examId = req.params.id;
      const publishStatus = req.body?.isPublished !== undefined ? req.body.isPublished : null;
      const result = await examService.togglePublishExam(tenant, examId, publishStatus);
      return res.json(result);
    } catch (error) {
      logger.error('Error toggling exam publish status:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  // --- Routine Scheduler ---

  async routine(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId } = req.query;

      const [exams, classes] = await Promise.all([
        examService.getExams(tenant),
        academicService.getClasses(tenant.id, tenant.instituteType),
      ]);

      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;

      const [routines, subjects, teachers] = await Promise.all([
        examService.getExamRoutines(tenant, { examId: activeExamId, classId: activeClassId }),
        academicService.getSubjects(tenant.id, { classId: activeClassId }),
        academicService.getAvailableTeachers(tenant),
      ]);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, routines, subjects, teachers });
      }

      res.render('examinations/routine', {
        layout: 'layouts/main',
        title: `পরীক্ষার রুটিন বিল্ডার - ${tenant.name}`,
        exams,
        classes,
        activeExamId,
        activeClassId,
        routines,
        subjects,
        teachers,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error loading routine page:', error);
      next(error);
    }
  }

  async saveRoutine(req, res, next) {
    try {
      const tenant = req.tenant;
      const saved = await examService.saveRoutineItem(tenant, req.body);
      return res.json({
        success: true,
        routine: saved,
        message: 'রুটিন তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।',
      });
    } catch (error) {
      logger.error('Error saving routine:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteRoutine(req, res, next) {
    try {
      const tenant = req.tenant;
      const routineId = req.params.id;
      const result = await examService.deleteRoutineItem(tenant, routineId);
      return res.json(result);
    } catch (error) {
      logger.error('Error deleting routine item:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async printRoutine(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId } = req.query;

      const [exam, classes] = await Promise.all([
        examService.getExamById(tenant, examId),
        academicService.getClasses(tenant.id, tenant.instituteType),
      ]);

      const targetClass = classes.find(c => c.id === classId) || classes[0];
      const routines = await examService.getExamRoutines(tenant, {
        examId: exam?.id,
        classId: targetClass?.id,
      });

      res.render('examinations/routine-print', {
        layout: 'layouts/print',
        title: `পরীক্ষার রুটিন - ${exam?.title || ''}`,
        tenant,
        exam,
        targetClass,
        routines,
        toBanglaNumber,
        formatDate,
      });
    } catch (error) {
      logger.error('Error rendering print routine:', error);
      next(error);
    }
  }

  // --- Bulk Admit Cards, Seat Plan & Hall Attendance ---

  async bulkAdmitCards(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId, studentId } = req.query;
      const role = String(req.user?.role || '').toUpperCase();

      if (role === 'PARENT' || role === 'GUARDIAN') {
        const owned = studentId ? await isStudentOwnedByGuardian(req.user, studentId, tenant.id) : null;
        if (!owned) {
          return res.status(403).render('errors/403', {
            title: 'প্রবেশাধিকার সংরক্ষিত',
            message: 'অভিভাবক শুধুমাত্র নিজের সন্তানের প্রবেশপত্র দেখতে পারবেন।',
            userRole: role,
            suggestedUrl: '/examinations',
          });
        }
      }

      const exams = await examService.getExams(tenant);
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);

      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;

      const admitData = await examService.getBulkAdmitCards(tenant, {
        examId: activeExamId,
        classId: activeClassId,
      }, req);

      if ((role === 'PARENT' || role === 'GUARDIAN') && Array.isArray(admitData.students)) {
        admitData.students = admitData.students.filter((s) => s.id === studentId || s.studentIdCode === studentId);
      }

      const settings = await documentSettingsRepository.getSettings(tenant.id, tenant);

      res.render('examinations/admit-cards-bulk', {
        layout: 'layouts/print',
        title: `Admit Cards - ${admitData.exam.title} (${admitData.targetClass.name})`,
        ...admitData,
        settings,
        toBanglaNumber,
        formatDate,
      });
    } catch (error) {
      logger.error('Error generating bulk admit cards:', error);
      next(error);
    }
  }

  async seatPlan(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId } = req.query;

      const exams = await examService.getExams(tenant);
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);

      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;

      const seatPlanData = await examService.getSeatPlanData(tenant, {
        examId: activeExamId,
        classId: activeClassId,
      });

      res.render('examinations/seat-plan', {
        layout: 'layouts/print',
        title: `Seat Plan - ${seatPlanData.exam?.title || ''}`,
        ...seatPlanData,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error generating seat plan:', error);
      next(error);
    }
  }

  async hallAttendance(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId } = req.query;

      const exams = await examService.getExams(tenant);
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);

      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;

      const hallData = await examService.getHallAttendanceSheet(tenant, {
        examId: activeExamId,
        classId: activeClassId,
      });

      res.render('examinations/hall-sheet', {
        layout: 'layouts/print',
        title: `Hall Attendance Sheet - ${hallData.exam?.title || ''}`,
        ...hallData,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error generating hall attendance sheet:', error);
      next(error);
    }
  }

  // --- Marks Entry & Tabulation ---

  async marksEntry(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId, subjectId } = req.query;

      const exams = await examService.getExams(tenant);
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);

      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;

      const subjects = await academicService.getSubjects(tenant.id, { classId: activeClassId });
      const activeSubjectId = subjectId || subjects[0]?.id;

      const data = await examService.getMarksEntryData(tenant, {
        examId: activeExamId,
        classId: activeClassId,
        subjectId: activeSubjectId,
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, ...data });
      }

      res.render('examinations/marks-entry', {
        layout: 'layouts/main',
        title: `নম্বর এন্ট্রি ও মূল্যায়ন - ${tenant.name}`,
        exams,
        ...data,
        activeExamId,
        activeClassId,
        activeSubjectId,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error loading marks entry page:', error);
      next(error);
    }
  }

  async saveMarks(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId, subjectId, marksList } = req.body;

      // Server-side Result Lock enforcement
      const exams = await examService.getExams(tenant);
      const activeExam = exams.find((e) => e.id === examId);
      const isLockedInMem = this._lockedExamIds && this._lockedExamIds.has(`${tenant.id}:${examId}`);
      if ((activeExam && activeExam.isResultLocked) || isLockedInMem) {
        return res.status(403).json({
          success: false,
          message: res.locals.locale === 'en' ? 'Results are locked for this exam. Unlock before editing marks.' : 'এই পরীক্ষার ফলাফল লক করা আছে। নম্বর সম্পাদনা করতে আগে আনলক করুন।',
        });
      }

      const result = await examService.saveBatchMarks(tenant, {
        examId,
        classId,
        subjectId,
        marksList,
      });

      return res.json({
        success: true,
        count: result.count,
        marks: result.marks,
        message: `${result.count} জন শিক্ষার্থীর নম্বর সফলভাবে সংরক্ষণ করা হয়েছে।`,
      });
    } catch (error) {
      logger.error('Error saving marks:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async tabulation(req, res, next) {
    try {
      if (req.query.mode === 'cumulative') {
        return this.cumulativeTabulation(req, res, next);
      }
      const tenant = req.tenant;
      const { examId, classId } = req.query;

      const exams = await examService.getExams(tenant);
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);

      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;

      const targetClass = classes.find(c => c.id === activeClassId);

      const tabulationData = await examService.getTabulationData(tenant, {
        examId: activeExamId,
        classId: activeClassId,
      });

      if (wantsJson(req)) {
        return res.json({ success: true, exams, classes, ...tabulationData });
      }

      res.render('examinations/tabulation', {
        layout: 'layouts/print',
        title: `টেবুলেশন শিট (Tabulation Sheet) - ${tabulationData.exam?.title || ''}`,
        tenant,
        exams,
        classes,
        targetClass,
        activeExamId,
        activeClassId,
        ...tabulationData,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error generating tabulation sheet:', error);
      next(error);
    }
  }

  async marksheet(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.studentId;
      const examId = req.query.examId;
      const role = String(req.user?.role || '').toUpperCase();

      if (role === 'PARENT' || role === 'GUARDIAN') {
        const owned = await isStudentOwnedByGuardian(req.user, studentId, tenant.id);
        if (!owned) {
          return res.status(403).render('errors/403', {
            title: 'প্রবেশাধিকার সংরক্ষিত',
            message: 'আপনি শুধুমাত্র আপনার নিজের সন্তানের নম্বরপত্র দেখতে পারবেন।',
            userRole: role,
            suggestedUrl: '/guardian',
          });
        }
      }

      const exams = await examService.getExams(tenant);
      const activeExamId = examId || exams[0]?.id;
      const targetExam = exams.find((e) => e.id === activeExamId);

      if ((role === 'PARENT' || role === 'GUARDIAN') && targetExam && !targetExam.isPublished) {
        return res.status(403).render('errors/403', {
          title: 'ফলাফল অপ্রকাশিত',
          message: 'এই পরীক্ষার ফলাফল এখনো প্রকাশিত হয়নি।',
          userRole: role,
          suggestedUrl: '/examinations',
        });
      }

      const marksheetData = await examService.getStudentMarksheet(tenant, {
        examId: activeExamId,
        studentId,
      });

      const settings = await documentSettingsRepository.getSettings(tenant.id, tenant);

      res.render('examinations/marksheet', {
        layout: 'layouts/print',
        title: `একাডেমিক নম্বরপত্র - ${marksheetData.student.fullName} (${marksheetData.student.studentIdCode})`,
        ...marksheetData,
        settings,
        toBanglaNumber,
        formatDate,
      });
    } catch (error) {
      logger.error('Error generating student marksheet:', error);
      next(error);
    }
  }

  async meritList(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId } = req.query;

      const exams = await examService.getExams(tenant);
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);

      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;

      const targetClass = classes.find(c => c.id === activeClassId);

      const results = await examService.getTabulationData(tenant, {
        examId: activeExamId,
        classId: activeClassId,
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, ...results });
      }

      res.render('examinations/merit-list', {
        layout: 'layouts/main',
        title: `মেধাতালিকা ও ফলাফল বিশ্লেষণ - ${tenant.name}`,
        exams,
        classes,
        targetClass,
        activeExamId,
        activeClassId,
        ...results,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error generating merit list:', error);
      next(error);
    }
  }

  /**
   * Class-Wise & Section/Department-Wise Results Hub
   * GET /admin/exams/results
   */
  async resultsHub(req, res, next) {
    try {
      const tenant = req.tenant;
      const { sessionId, examId, classId, sectionId, status = 'ALL', q = '', gradingMode } = req.query;

      const [academicSessions, classes] = await Promise.all([
        examService.getAcademicSessions(tenant),
        academicService.getClasses(tenant.id, tenant.instituteType),
      ]);
      const activeSessionId = sessionId || (academicSessions.find((s) => s.isCurrent)?.id || academicSessions[0]?.id || '');
      const exams = await examService.getExams(tenant, activeSessionId ? { academicSessionId: activeSessionId } : {});
      const activeExamId = examId || exams[0]?.id || '';
      const activeClassId = classId || classes[0]?.id || '';
      const sections = activeClassId ? await academicService.getSections(tenant.id, { classId: activeClassId }) : [];
      const activeSectionId = sectionId || '';

      const results = (activeExamId && activeClassId)
        ? await examService.getTabulationData(tenant, {
            examId: activeExamId,
            classId: activeClassId,
            sectionId: activeSectionId || null,
            gradingModeOverride: gradingMode || null,
          })
        : { subjects: [], broadsheet: [], stats: {}, meritList: [], failedList: [], tenantConfig: {}, gradingMode: 'GPA_LETTER' };

      const term = String(q || '').trim().toLowerCase();
      let filteredRows = results.broadsheet || [];
      if (status === 'PASSED') {
        filteredRows = filteredRows.filter((r) => r.resultStatus === 'PASSED');
      } else if (status === 'FAILED') {
        filteredRows = filteredRows.filter((r) => r.resultStatus !== 'PASSED');
      } else if (status === 'MERIT_TOP') {
        filteredRows = filteredRows.filter((r) => r.resultStatus === 'PASSED').slice(0, 10);
      }
      if (term) {
        filteredRows = filteredRows.filter((r) =>
          String(r.fullName || '').toLowerCase().includes(term) ||
          String(r.fullNameBn || '').toLowerCase().includes(term) ||
          String(r.studentIdCode || '').toLowerCase().includes(term) ||
          String(r.rollNumber || '').includes(term)
        );
      }

      res.render('examinations/results', {
        layout: 'layouts/main',
        title: `শ্রেণি ও বিভাগভিত্তিক ফলাফল - ${tenant.name}`,
        academicSessions,
        exams,
        classes,
        sections,
        activeSessionId,
        activeExamId,
        activeClassId,
        activeSectionId,
        status,
        q,
        targetClass: classes.find((c) => c.id === activeClassId) || null,
        targetSection: sections.find((s) => s.id === activeSectionId) || null,
        ...results,
        filteredRows,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error loading class/section results hub:', error);
      next(error);
    }
  }

  /**
   * 1-Click Recalculate Class/Section Results
   * POST /admin/exams/results/recalculate
   */
  async recalculateResults(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId, sectionId, gradingMode } = req.body;
      if (!examId || !classId) {
        return res.status(400).json({ success: false, message: 'পরীক্ষা এবং শ্রেণি নির্বাচন করুন।' });
      }
      const results = await examService.getTabulationData(tenant, {
        examId,
        classId,
        sectionId: sectionId || null,
        gradingModeOverride: gradingMode || null,
      });
      return res.json({
        success: true,
        message: `${toBanglaNumber(results.broadsheet?.length || 0)} জন শিক্ষার্থীর ফলাফল সফলভাবে পুনঃগণনা করা হয়েছে।`,
        stats: results.stats,
        count: results.broadsheet?.length || 0,
      });
    } catch (error) {
      logger.error('Error recalculating results:', error);
      next(error);
    }
  }

  /**
   * Bulk Print Class/Section Results (Page-break per student marksheet)
   * GET /admin/exams/results/bulk-print
   */
  async bulkPrintResults(req, res, next) {
    try {
      const tenant = req.tenant;
      const { examId, classId, sectionId, status = 'ALL', q = '', gradingMode } = req.query;
      const exams = await examService.getExams(tenant);
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);
      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;
      const sections = activeClassId ? await academicService.getSections(tenant.id, { classId: activeClassId }) : [];

      const [results, settings] = await Promise.all([
        examService.getTabulationData(tenant, {
          examId: activeExamId,
          classId: activeClassId,
          sectionId: sectionId || null,
          gradingModeOverride: gradingMode || null,
        }),
        documentSettingsRepository.getSettings(tenant.id, tenant),
      ]);

      const term = String(q || '').trim().toLowerCase();
      let rows = results.broadsheet || [];
      if (status === 'PASSED') rows = rows.filter((r) => r.resultStatus === 'PASSED');
      else if (status === 'FAILED') rows = rows.filter((r) => r.resultStatus !== 'PASSED');
      else if (status === 'MERIT_TOP') rows = rows.filter((r) => r.resultStatus === 'PASSED').slice(0, 10);
      if (term) {
        rows = rows.filter((r) =>
          String(r.fullName || '').toLowerCase().includes(term) ||
          String(r.fullNameBn || '').toLowerCase().includes(term) ||
          String(r.studentIdCode || '').toLowerCase().includes(term) ||
          String(r.rollNumber || '').includes(term)
        );
      }

      const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
      const enrichedRows = await Promise.all(rows.map(async (r) => {
        const verifyUrl = `http://${tenant.subdomain}.${baseDomain}/verify/student/${r.studentId}`;
        const qrDataUri = await Promise.resolve().then(() => generateQRCodeDataURI(verifyUrl)).catch(() => null);
        return { ...r, qrDataUri };
      }));

      res.render('examinations/results-bulk-print', {
        layout: 'layouts/print',
        title: `বাল্ক মার্কশিট প্রিন্ট - ${tenant.name}`,
        targetClass: classes.find((c) => c.id === activeClassId) || null,
        targetSection: sections.find((s) => s.id === sectionId) || null,
        ...results,
        rows: enrichedRows,
        settings,
        toBanglaNumber,
        formatDate,
      });
    } catch (error) {
      logger.error('Error generating bulk print results: ' + (error?.stack || error?.message || error));
      next(error);
    }
  }

  // --- Module 3C: Exam Halls & Rooms ---
  async hallsPage(req, res, next) {
    try {
      const [halls, exams] = await Promise.all([
        seatPlanService.getHalls(req.tenant.id),
        examService.getExams(req.tenant),
      ]);
      res.render('examinations/halls', {
        title: res.locals.t('exams.halls_title', 'Exam Halls & Rooms'),
        halls,
        exams,
      });
    } catch (err) {
      next(err);
    }
  }

  async createHall(req, res) {
    try {
      const hall = await seatPlanService.createHall(req.tenant.id, req.body);
      return res.json({ success: true, hall });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async deleteHall(req, res) {
    try {
      await seatPlanService.deleteHall(req.tenant.id, req.params.id);
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // --- Module 3D: Invigilation Duty ---
  async invigilationPage(req, res, next) {
    try {
      const [slots, halls, exams, staff] = await Promise.all([
        seatPlanService.getScheduleSlots(req.tenant.id, req.query.examId || null),
        seatPlanService.getHalls(req.tenant.id),
        examService.getExams(req.tenant),
        hrRepo.listStaff ? hrRepo.listStaff(req.tenant.id).catch(() => []) : [],
      ]);
      res.render('examinations/invigilation', {
        title: res.locals.t('exams.invigilation_title', 'Invigilation Duty Roster'),
        slots,
        halls,
        exams,
        teachers: staff || [],
      });
    } catch (err) {
      next(err);
    }
  }

  async addScheduleSlot(req, res) {
    try {
      const result = await seatPlanService.addScheduleSlot(req.tenant.id, req.body);
      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // --- Module 3E: Discipline / Incidents Log ---
  async incidentsPage(req, res, next) {
    try {
      const [incidents, halls, exams] = await Promise.all([
        seatPlanService.getIncidents(req.tenant.id, req.query.examId || null),
        seatPlanService.getHalls(req.tenant.id),
        examService.getExams(req.tenant),
      ]);
      res.render('examinations/incidents', {
        title: res.locals.t('exams.incidents_title', 'Exam Discipline & Incidents'),
        incidents,
        halls,
        exams,
      });
    } catch (err) {
      next(err);
    }
  }

  async createIncident(req, res) {
    try {
      const incident = await seatPlanService.createIncident(req.tenant.id, {
        ...req.body,
        recordedByName: req.user?.fullName || 'Invigilator',
      });
      return res.json({ success: true, incident });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // --- Module 3F: 4-Step Seat Plan Studio ---
  async seatPlanStudio(req, res, next) {
    try {
      if (req.query.print === '1') return this.seatPlan(req, res, next);
      const tenant = req.tenant;
      const [exams, classes, halls, savedPlans] = await Promise.all([
        examService.getExams(tenant),
        academicService.getClasses(tenant.id, tenant.instituteType),
        seatPlanService.getHalls(tenant.id),
        seatPlanService.getSavedSeatPlans(tenant.id),
      ]);
      res.render('examinations/seat-plan-studio', {
        title: res.locals.t('seatPlan.title', 'Seat Plan Studio'),
        exams,
        classes,
        halls,
        savedPlans,
        strategies: seatPlanService.SEATING_STRATEGIES,
        setPatterns: seatPlanService.SET_PATTERNS,
        genderRules: seatPlanService.GENDER_RULES,
      });
    } catch (err) {
      next(err);
    }
  }

  async generateSeatPlanApi(req, res) {
    try {
      const tenant = req.tenant;
      const allHalls = await seatPlanService.getHalls(tenant.id);
      const selectedHallIds = Array.isArray(req.body.hallIds) ? req.body.hallIds : [];
      const halls = selectedHallIds.length > 0 ? allHalls.filter((h) => selectedHallIds.includes(h.id)) : allHalls;

      const seatData = await examService.getSeatPlanData(tenant, {
        examId: req.body.examId,
        classId: req.body.classId,
      }).catch(() => ({ seats: [] }));

      const students = (seatData.seats && seatData.seats.length > 0)
        ? seatData.seats.map((s, idx) => ({ id: s.studentId || `st-${idx}`, name: s.studentName || `Candidate ${idx + 1}`, roll: s.rollNumber || idx + 1, gender: s.gender || (idx % 2 === 0 ? 'MALE' : 'FEMALE') }))
        : Array.from({ length: 30 }, (_, i) => ({ id: `demo-${i + 1}`, name: `Candidate ${i + 1}`, roll: i + 1, gender: i % 2 === 0 ? 'MALE' : 'FEMALE' }));

      const result = seatPlanService.generateAllocation({
        students,
        halls,
        strategy: req.body.strategy,
        setPattern: req.body.setPattern,
        setCount: req.body.setCount,
        genderFilter: req.body.genderFilter,
        genderRule: req.body.genderRule,
      });
      return res.json({ success: true, ...result, totalStudents: students.length });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async saveSeatPlanApi(req, res) {
    try {
      const saved = await seatPlanService.saveSeatPlan(req.tenant.id, req.body);
      return res.json({ success: true, plan: saved });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // --- Module 4: Result Lock & 4C/4E Tabs ---
  async toggleResultLock(req, res) {
    try {
      const tenant = req.tenant;
      const examId = req.params.id;
      const exams = await examService.getExams(tenant);
      const exam = exams.find((e) => e.id === examId);
      if (!this._lockedExamIds) this._lockedExamIds = new Set();
      const lockKey = `${tenant.id}:${examId}`;
      const currentlyLocked = (exam && exam.isResultLocked) || this._lockedExamIds.has(lockKey);
      const nextLocked = !currentlyLocked;
      if (exam) exam.isResultLocked = nextLocked;
      if (nextLocked) this._lockedExamIds.add(lockKey);
      else this._lockedExamIds.delete(lockKey);
      if (process.env.DB_DISABLED !== 'true') {
        const { prisma } = require('../config/database');
        await prisma.examTerm.updateMany({ where: { id: examId, tenantId: tenant.id }, data: { isResultLocked: nextLocked } }).catch(() => null);
      }
      return res.json({ success: true, isResultLocked: nextLocked });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async resultsSubjectsPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const [exams, classes, subjects, examConfig] = await Promise.all([
        examService.getExams(tenant),
        academicService.getClasses(tenant.id, tenant.instituteType),
        academicService.getSubjects(tenant.id).catch(() => []),
        examService.getExamConfig ? examService.getExamConfig(tenant.id).catch(() => ({})) : {},
      ]);
      res.render('examinations/results-subjects', {
        title: res.locals.t('results.subjects_policy', 'Subject & Grading Policy'),
        exams,
        classes,
        subjects,
        examConfig,
      });
    } catch (err) {
      next(err);
    }
  }

  async resultsTranscriptPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const [exams, classes] = await Promise.all([
        examService.getExams(tenant),
        academicService.getClasses(tenant.id, tenant.instituteType),
      ]);
      const activeExamId = req.query.examId || exams[0]?.id;
      const activeClassId = req.query.classId || classes[0]?.id;
      const results = await examService.getTabulationData(tenant, { examId: activeExamId, classId: activeClassId });
      res.render('examinations/results-transcript', {
        title: res.locals.t('results.transcripts_title', 'Transcripts & Marksheets'),
        exams,
        classes,
        activeExamId,
        activeClassId,
        rows: results.broadsheet || [],
      });
    } catch (err) {
      next(err);
    }
  }
}

export default new ExamController();
