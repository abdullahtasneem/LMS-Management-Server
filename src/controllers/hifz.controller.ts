/**
 * Hifz Controller
 * Dedicated to Qawmi Madrasa Daily Hifz / Nazera Tracking Module
 * Manages Sabaq (New Lesson), Sabqi (Recent Revision), and Manzil (Retention).
 */

const _hifzService_mod = require('../services/hifz.service');


const hifzService = _hifzService_mod?.default || _hifzService_mod;
const _academicService_mod = require('../services/academic.service');

const academicService = _academicService_mod?.default || _academicService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class HifzController {
  /**
   * Render daily Hifz tracking sheet for a Halqa
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const date = req.query.date || new Date().toISOString().split('T')[0];
      const academicData = await academicService.getDashboardData(tenant.id, tenant.instituteType);

      const classes = academicData.classes || [];
      const defaultClassId = classes[0] ? classes[0].id : null;
      const classId = req.query.classId || defaultClassId;
      const sectionId = req.query.sectionId || null;

      let sheet = { students: [], totalStudents: 0 };
      if (classId) {
        sheet = await hifzService.getDailyHifzSheet(tenant, { classId, sectionId, date });
      }

      res.render('hifz/index', {
        layout: 'layouts/main',
        title: `${res.locals.__('nav.hifz_tracker')} - ${tenant.name}`,
        date,
        selectedClassId: classId,
        selectedSectionId: sectionId,
        classes,
        sheet,
      });
    } catch (error) {
      logger.error('Error loading Hifz sheet:', error);
      next(error);
    }
  }

  /**
   * Submit daily Hifz logs
   */
  async save(req, res, next) {
    try {
      const tenant = req.tenant;
      const { classId, sectionId, date, logs } = req.body;

      const result = await hifzService.saveDailyLogs(tenant, {
        classId,
        sectionId,
        date,
        logs,
        teacherId: req.user?.fullName || 'Ustad',
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, message: 'Hifz log saved successfully', result });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'দৈনিক ছবক ও মনজিল সফলভাবে সংরক্ষিত হয়েছে!',
      };

      res.redirect(`/hifz?classId=${classId}&sectionId=${sectionId || ''}&date=${date}`);
    } catch (error) {
      logger.error('Error saving Hifz logs:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  /**
   * View single student's complete historical Hifz progression
   */
  async studentHistory(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.studentId;

      const data = await hifzService.getStudentHifzHistory(tenant, studentId);

      res.render('hifz/student-history', {
        layout: 'layouts/main',
        title: `হিফজ অগ্রগতি - ${data.student.user.fullName}`,
        ...data,
      });
    } catch (error) {
      logger.error('Error loading student Hifz history:', error);
      next(error);
    }
  }
}

export default new HifzController();
