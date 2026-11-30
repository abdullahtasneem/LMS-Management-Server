/**
 * Examination Controller
 * Manages HTTP and API interactions for Exam Terms, Routines,
 * Admit Cards, Seat Plans, Marks Entry, Tabulation, and Marksheets.
 */

const examService = require('../services/exam.service');
const academicService = require('../services/academic.service');
const documentSettingsRepository = require('../repositories/documentSettings.repository');
const { toBanglaNumber, formatDate } = require('../utils/helpers');
const logger = require('../utils/logger');

class ExamController {
  /**
   * Main Examination Dashboard & Terms Manager
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const [exams, classes] = await Promise.all([
        examService.getExams(tenant, req.query),
        academicService.getClasses(tenant.id, tenant.instituteType),
      ]);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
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
      const { examId, classId } = req.query;

      const exams = await examService.getExams(tenant);
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);

      const activeExamId = examId || exams[0]?.id;
      const activeClassId = classId || classes[0]?.id;

      const admitData = await examService.getBulkAdmitCards(tenant, {
        examId: activeExamId,
        classId: activeClassId,
      }, req);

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

      const result = await examService.saveBatchMarks(tenant, {
        examId,
        classId,
        subjectId,
        marksList,
      });

      return res.json({
        success: true,
        count: result.count,
        message: `${result.count} জন শিক্ষার্থীর নম্বর সফলভাবে সংরক্ষণ করা হয়েছে।`,
      });
    } catch (error) {
      logger.error('Error saving marks:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async tabulation(req, res, next) {
    try {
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

      if (req.xhr || req.headers.accept?.includes('application/json')) {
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

      const exams = await examService.getExams(tenant);
      const activeExamId = examId || exams[0]?.id;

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
}

module.exports = new ExamController();
