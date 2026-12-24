/**
 * Routine Studio Controller
 * 6 Sub-Pages: Weekly Class Matrix, Universal Master, Teacher Workload,
 * Weekly Topics, Full-Year Studio, Govt Holidays Calendar + Print PDF.
 */

const _routineRepo_mod = require('../repositories/routine.repository');


const routineRepo = _routineRepo_mod?.default || _routineRepo_mod;
const _academicRepo_mod = require('../repositories/academic.repository');

const academicRepo = _academicRepo_mod?.default || _academicRepo_mod;
const { validatePayload } = require('../utils/validator');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const SESSIONS = ['2026-2027 (Current)', '2025-2026', '2024-2025', '2026 (Single Year)', '2027-2028 (Upcoming)'];
const MONTHS = [
  { num: 1, en: 'January', bn: 'জানুয়ারি' },
  { num: 2, en: 'February', bn: 'ফেব্রুয়ারি' },
  { num: 3, en: 'March', bn: 'মার্চ' },
  { num: 4, en: 'April', bn: 'এপ্রিল' },
  { num: 5, en: 'May', bn: 'মে' },
  { num: 6, en: 'June', bn: 'জুন' },
  { num: 7, en: 'July', bn: 'জুলাই' },
  { num: 8, en: 'August', bn: 'আগস্ট' },
  { num: 9, en: 'September', bn: 'সেপ্টেম্বর' },
  { num: 10, en: 'October', bn: 'অক্টোবর' },
  { num: 11, en: 'November', bn: 'নভেম্বর' },
  { num: 12, en: 'December', bn: 'ডিসেম্বর' },
];
const WEEKS = [
  { num: 1, en: 'Week 1: 1–7', bn: 'সপ্তাহ ১: ১–৭' },
  { num: 2, en: 'Week 2: 8–14', bn: 'সপ্তাহ ২: ৮–১৪' },
  { num: 3, en: 'Week 3: 15–21', bn: 'সপ্তাহ ৩: ১৫–২১' },
  { num: 4, en: 'Week 4: 22–28', bn: 'সপ্তাহ ৪: ২২–২৮' },
  { num: 5, en: 'Week 5: 29–End', bn: 'সপ্তাহ ৫: ২৯–শেষ' },
];

class RoutineController {
  _extractFilters(req) {
    return {
      sessionLabel: req.query.sessionLabel || req.body?.sessionLabel || SESSIONS[0],
      calendarYear: Number(req.query.calendarYear || req.body?.calendarYear || 2026),
      monthNumber: Number(req.query.monthNumber || req.body?.monthNumber || new Date().getMonth() + 1),
      weekNumber: Number(req.query.weekNumber || req.body?.weekNumber || 1),
      classKey: req.query.classKey || req.body?.classKey || 'CLASS_6',
      sectionKey: req.query.sectionKey || req.body?.sectionKey || 'A',
      shiftKey: req.query.shiftKey || req.body?.shiftKey || 'DAY',
    };
  }

  async _sharedLookups(tenantId, instituteType, filters) {
    const [classes, sections, teachers, subjects, periods] = await Promise.all([
      routineRepo.getClassCatalog(tenantId, instituteType),
      routineRepo.getSectionsCatalog(tenantId),
      routineRepo.getTeachersCatalog(tenantId),
      academicRepo.getSubjects ? academicRepo.getSubjects(tenantId).catch(() => []) : [],
      routineRepo.getPeriods(tenantId, filters.shiftKey, filters.classKey),
    ]);
    return { classes, sections, teachers, subjects, periods, sessions: SESSIONS, months: MONTHS, weeks: WEEKS, days: routineRepo.DAYS_ORDER };
  }

  // 1A. Weekly Class Matrix
  async weeklyMatrix(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const filters = this._extractFilters(req);
      const [lookups, slots] = await Promise.all([
        this._sharedLookups(tenantId, req.instituteType, filters),
        routineRepo.getSlots(tenantId, filters),
      ]);
      res.render('routine/index', {
        title: res.locals.t('routine.title', 'Routine Studio'),
        activeTab: 'weekly',
        filters,
        slots,
        ...lookups,
      });
    } catch (err) {
      logger.error('Routine weeklyMatrix error:', err);
      next(err);
    }
  }

  async printWeekly(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const filters = this._extractFilters(req);
      const [lookups, slots] = await Promise.all([
        this._sharedLookups(tenantId, req.instituteType, filters),
        routineRepo.getSlots(tenantId, filters),
      ]);
      res.render('routine/print', {
        layout: 'layouts/print',
        title: 'Class Routine Print',
        filters,
        slots,
        showSignatures: req.query.signatures !== '0',
        showBreakdown: req.query.breakdown !== '0',
        showRooms: req.query.rooms !== '0',
        ...lookups,
      });
    } catch (err) {
      next(err);
    }
  }

  async saveSlot(req, res) {
    try {
      const tenantId = req.tenant.id;
      const check = validatePayload(req.body, {
        dayOfWeek: { required: true, type: 'enum', values: routineRepo.DAYS_ORDER },
        periodKey: { required: true },
        startTime: { default: '10:00' },
        endTime: { default: '10:45' },
        subjectName: { required: false, default: '' },
        teacherStaffId: { required: false },
        teacherName: { required: false },
        roomNo: { required: false },
        topic: { required: false },
        isBreak: { type: 'boolean', default: false },
        isHoliday: { type: 'boolean', default: false },
        holidayTitle: { required: false },
        scope: { type: 'enum', values: ['THIS_WEEK', 'ALL_WEEKS'], default: 'ALL_WEEKS' },
        sessionLabel: { default: SESSIONS[0] },
        calendarYear: { type: 'number', default: 2026 },
        monthNumber: { type: 'number', default: 1 },
        weekNumber: { type: 'number', default: 1 },
        classKey: { default: 'CLASS_6' },
        sectionKey: { default: 'A' },
        shiftKey: { default: 'DAY' },
      });
      if (!check.valid) return res.status(400).json({ success: false, message: check.errors.join(', ') });
      if (!check.data.isBreak && !check.data.isHoliday && !check.data.subjectName) {
        return res.status(400).json({ success: false, message: 'Subject is required for regular class slots' });
      }
      const result = await routineRepo.upsertSlot(tenantId, { ...check.data, id: req.body.id || undefined });
      return res.json({ success: true, ...result });
    } catch (err) {
      logger.error('Routine saveSlot error:', err);
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async deleteSlot(req, res) {
    try {
      await routineRepo.deleteSlot(req.tenant.id, req.params.id);
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async autoFill(req, res) {
    try {
      const filters = this._extractFilters(req);
      const count = await routineRepo.autoFillPreset(req.tenant.id, filters);
      return res.json({ success: true, count });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async saveCustomPeriods(req, res) {
    try {
      const periods = Array.isArray(req.body.periods) ? req.body.periods : [];
      const saved = await routineRepo.savePeriods(req.tenant.id, {
        shiftKey: req.body.shiftKey || 'DAY',
        classKey: req.body.classKey || 'ALL',
        copySourceClass: req.body.copySourceClass || null,
        periods,
      });
      return res.json({ success: true, periods: saved });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async publish(req, res) {
    try {
      const filters = this._extractFilters(req);
      await routineRepo.publishRoutine(req.tenant.id, filters);
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // 1B. Universal Master Routine
  async universal(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const filters = this._extractFilters(req);
      const [lookups, master] = await Promise.all([
        this._sharedLookups(tenantId, req.instituteType, filters),
        routineRepo.getUniversalMaster(tenantId),
      ]);
      res.render('routine/universal', {
        title: res.locals.t('routine.universal_title', 'Universal Master Routine'),
        activeTab: 'universal',
        filters,
        rows: master.rows,
        dutyRosters: master.dutyRosters,
        ...lookups,
      });
    } catch (err) {
      next(err);
    }
  }

  async universalAction(req, res) {
    try {
      const tenantId = req.tenant.id;
      const { action } = req.body;
      if (action === 'add_row') {
        const check = validatePayload(req.body, { classTitle: { required: true } });
        if (!check.valid) return res.status(400).json({ success: false, message: check.errors.join(', ') });
        const row = await routineRepo.addUniversalRow(tenantId, { classTitle: check.data.classTitle, notes: req.body.notes });
        return res.json({ success: true, row });
      }
      if (action === 'edit_slot') {
        const row = await routineRepo.updateUniversalSlot(tenantId, req.body);
        return res.json({ success: true, row });
      }
      if (action === 'load_sample' || action === 'auto_compile') {
        const master = await routineRepo.loadUniversalSample(tenantId);
        return res.json({ success: true, ...master });
      }
      if (action === 'reset') {
        await routineRepo.resetUniversal(tenantId);
        return res.json({ success: true });
      }
      if (action === 'duty_roster') {
        const saved = await routineRepo.saveDutyRoster(tenantId, req.body);
        return res.json({ success: true, roster: saved });
      }
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // 1C. Teacher Workload Inspector
  async workload(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const filters = this._extractFilters(req);
      const [lookups, workloads] = await Promise.all([
        this._sharedLookups(tenantId, req.instituteType, filters),
        routineRepo.getTeacherWorkload(tenantId, filters),
      ]);
      res.render('routine/workload', {
        title: res.locals.t('routine.workload_title', 'Teacher Workload Inspector'),
        activeTab: 'workload',
        filters,
        workloads,
        ...lookups,
      });
    } catch (err) {
      next(err);
    }
  }

  // 1D. Weekly Topics
  async topics(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const filters = this._extractFilters(req);
      const [lookups, slots] = await Promise.all([
        this._sharedLookups(tenantId, req.instituteType, filters),
        routineRepo.getSlots(tenantId, filters),
      ]);
      res.render('routine/topics', {
        title: res.locals.t('routine.topics_title', 'Weekly Lesson Topics'),
        activeTab: 'topics',
        filters,
        slots: slots.filter((s) => !s.isBreak && !s.isHoliday),
        ...lookups,
      });
    } catch (err) {
      next(err);
    }
  }

  async saveTopics(req, res) {
    try {
      const count = await routineRepo.saveWeeklyTopics(req.tenant.id, req.body.updates || []);
      return res.json({ success: true, count });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // 1E. Full-Year Routine Studio
  async fullYear(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const filters = this._extractFilters(req);
      const lookups = await this._sharedLookups(tenantId, req.instituteType, filters);
      const rows = lookups.classes.slice(0, 12).map((c) => ({
        classKey: c.key,
        classNameEn: c.nameEn,
        classNameBn: c.nameBn,
        shift: filters.shiftKey,
        term1Slots: 30,
        term2Slots: 30,
        totalSlots: 60,
      }));
      res.render('routine/full-year', {
        title: res.locals.t('routine.full_year_title', 'Full-Year Routine Studio'),
        activeTab: 'full-year',
        filters,
        rows,
        ...lookups,
      });
    } catch (err) {
      next(err);
    }
  }

  async deployFullYear(req, res) {
    try {
      const filters = this._extractFilters(req);
      const scope = req.body.scope || 'CLASS';
      if (scope === 'ALL') {
        const classes = await routineRepo.getClassCatalog(req.tenant.id, req.instituteType);
        for (const c of classes.slice(0, 6)) {
          await routineRepo.autoFillPreset(req.tenant.id, { ...filters, classKey: c.key });
        }
      } else {
        await routineRepo.autoFillPreset(req.tenant.id, filters);
      }
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // 1F. Govt Holidays Calendar
  async holidays(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const year = Number(req.query.calendarYear || 2026);
      const category = req.query.category || 'ALL';
      const holidays = await routineRepo.getHolidays(tenantId, year, category);
      res.render('routine/holidays', {
        title: res.locals.t('routine.holidays_title', 'Govt Holidays Calendar'),
        activeTab: 'holidays',
        year,
        category,
        holidays,
      });
    } catch (err) {
      next(err);
    }
  }

  async createHoliday(req, res) {
    try {
      const check = validatePayload(req.body, {
        titleEn: { required: true },
        titleBn: { required: false },
        category: { type: 'enum', values: ['NATIONAL', 'RELIGIOUS', 'CULTURAL'], default: 'NATIONAL' },
        calendarYear: { type: 'number', default: 2026 },
        startDate: { required: true },
        endDate: { required: false },
      });
      if (!check.valid) return res.status(400).json({ success: false, message: check.errors.join(', ') });
      const holiday = await routineRepo.createHoliday(req.tenant.id, check.data);
      return res.json({ success: true, holiday });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async deleteHoliday(req, res) {
    try {
      await routineRepo.deleteHoliday(req.tenant.id, req.params.id);
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }
}

export default new RoutineController();
