/**
 * Syllabus & Curriculum Controller
 * 5-Tab Hub: Curriculum & Chapters, Monthly Pacing Roadmap, Marks Distribution,
 * Teacher Progress & Accountability, and Resource Vault & Version History.
 */

const _syllabusRepo_mod = require('../repositories/syllabus.repository');


const syllabusRepo = _syllabusRepo_mod?.default || _syllabusRepo_mod;
const _routineRepo_mod = require('../repositories/routine.repository');

const routineRepo = _routineRepo_mod?.default || _routineRepo_mod;
const _noticeService_mod = require('../services/notice.service');

const noticeService = _noticeService_mod?.default || _noticeService_mod;
const { validatePayload } = require('../utils/validator');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class SyllabusController {
  async index(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      await syllabusRepo.ensureSeed(tenantId);

      const filters = {
        academicYear: req.query.academicYear || 'ALL',
        classKey: req.query.classKey || 'ALL',
        groupStream: req.query.groupStream || 'ALL',
        examTermLabel: req.query.examTermLabel || 'ALL',
      };

      const [plans, classes] = await Promise.all([
        syllabusRepo.getPlans(tenantId, filters),
        routineRepo.getClassCatalog(tenantId, req.instituteType),
      ]);

      const activePlanId = req.query.planId || (plans[0] ? plans[0].id : null);
      const activePlan = plans.find((p) => p.id === activePlanId) || plans[0] || null;
      const metrics = syllabusRepo.computeMetrics(activePlan);

      res.render('syllabus/index', {
        title: res.locals.t('syllabus.title', 'Syllabus & Curriculum'),
        filters,
        plans,
        activePlan,
        metrics,
        classes,
      });
    } catch (err) {
      logger.error('Syllabus index error:', err);
      next(err);
    }
  }

  async printHandbook(req, res, next) {
    try {
      const plan = await syllabusRepo.getPlanById(req.tenant.id, req.params.planId);
      if (!plan) return res.status(404).render('errors/404');
      res.render('syllabus/print', {
        layout: 'layouts/print',
        title: `${plan.titleEn} — Handbook`,
        plan,
        metrics: syllabusRepo.computeMetrics(plan),
      });
    } catch (err) {
      next(err);
    }
  }

  async exportCsv(req, res, next) {
    try {
      const plan = await syllabusRepo.getPlanById(req.tenant.id, req.params.planId);
      if (!plan) return res.status(404).send('Not found');
      const lines = ['Subject Code,Subject Name,Full Marks,CQ,MCQ,Practical,Pass Marks,Chapter,Month,Week,Status'];
      for (const s of plan.subjects || []) {
        for (const ch of s.chapters || []) {
          lines.push([
            `"${s.subjectCode}"`,
            `"${s.subjectNameEn}"`,
            s.fullMarks,
            s.cqMarks,
            s.mcqMarks,
            s.practicalMarks,
            s.passMarks,
            `"${ch.titleEn}"`,
            ch.targetMonth,
            ch.targetWeek,
            ch.isCompleted ? 'Completed' : 'Pending',
          ].join(','));
        }
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="syllabus-${plan.classKey}.csv"`);
      return res.send('\uFEFF' + lines.join('\n'));
    } catch (err) {
      next(err);
    }
  }

  async smartGenerate(req, res) {
    try {
      const plan = await syllabusRepo.smartGenerate(req.tenant.id, {
        ...req.body,
        actorName: req.user?.fullName || 'Admin',
      });
      return res.json({ success: true, plan });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async createPlan(req, res) {
    try {
      const check = validatePayload(req.body, {
        titleEn: { required: true },
        titleBn: { required: false },
        academicYear: { default: '2026-2027' },
        classKey: { default: 'CLASS_6' },
        groupStream: { default: 'General' },
        examTermLabel: { default: 'Annual' },
        targetDate: { required: false },
      });
      if (!check.valid) return res.status(400).json({ success: false, message: check.errors.join(', ') });
      const plan = await syllabusRepo.createPlan(req.tenant.id, check.data, req.user?.fullName || 'Admin');
      return res.json({ success: true, plan });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async addSubject(req, res) {
    try {
      const check = validatePayload(req.body, {
        planId: { required: true },
        subjectCode: { required: true },
        subjectNameEn: { required: true },
        subjectNameBn: { required: false },
        fullMarks: { type: 'number', min: 10, max: 500, default: 100 },
        cqMarks: { type: 'number', min: 0, max: 500, default: 70 },
        mcqMarks: { type: 'number', min: 0, max: 500, default: 30 },
        practicalMarks: { type: 'number', min: 0, max: 500, default: 0 },
        passMarks: { type: 'number', min: 1, max: 500, default: 33 },
        teacherName: { required: false },
      });
      if (!check.valid) return res.status(400).json({ success: false, message: check.errors.join(', ') });
      const plan = await syllabusRepo.getPlanById(req.tenant.id, check.data.planId);
      if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });
      if (plan.isLocked) return res.status(403).json({ success: false, message: 'Syllabus is locked' });
      const subject = await syllabusRepo.addSubject(req.tenant.id, check.data.planId, check.data);
      return res.json({ success: true, subject });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async addChapter(req, res) {
    try {
      const check = validatePayload(req.body, {
        subjectId: { required: true },
        titleEn: { required: true },
        titleBn: { required: false },
        subTopicsCount: { type: 'number', min: 1, max: 100, default: 3 },
        bloomLevel: { default: 'UNDERSTAND' },
        assessmentType: { default: 'WRITTEN' },
        weightPercent: { type: 'number', min: 1, max: 100, default: 10 },
        priority: { default: 'MEDIUM' },
        targetMonth: { type: 'number', min: 1, max: 12, default: 1 },
        targetWeek: { type: 'number', min: 1, max: 5, default: 1 },
        allocatedPeriods: { type: 'number', min: 1, max: 100, default: 6 },
      });
      if (!check.valid) return res.status(400).json({ success: false, message: check.errors.join(', ') });
      const chapter = await syllabusRepo.addChapter(req.tenant.id, check.data.subjectId, check.data);
      return res.json({ success: true, chapter });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async toggleChapter(req, res) {
    try {
      const chapter = await syllabusRepo.toggleChapterComplete(req.tenant.id, req.params.chapterId);
      return res.json({ success: true, chapter });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async toggleLock(req, res) {
    try {
      const plan = await syllabusRepo.toggleLock(req.tenant.id, req.params.planId, req.user?.fullName || 'Admin');
      return res.json({ success: true, plan });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async clonePlan(req, res) {
    try {
      const plan = await syllabusRepo.clonePlan(req.tenant.id, req.params.planId, {
        academicYear: req.body.academicYear,
        classKey: req.body.classKey,
        actorName: req.user?.fullName || 'Admin',
      });
      return res.json({ success: true, plan });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async syncTeachers(req, res) {
    try {
      const updated = await syllabusRepo.syncTeachersFromRoutine(req.tenant.id, req.params.planId);
      return res.json({ success: true, updated });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async publishNotice(req, res) {
    try {
      const plan = await syllabusRepo.getPlanById(req.tenant.id, req.params.planId);
      if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });
      if (noticeService && typeof noticeService.createNotice === 'function') {
        await noticeService.createNotice(req.tenant.id, {
          title: req.body.title || `Syllabus Published: ${plan.titleEn}`,
          category: 'ACADEMIC',
          audience: 'ALL',
          content: req.body.content || `The official syllabus for ${plan.titleEn} (${plan.academicYear}) has been published.`,
        }).catch(() => null);
      }
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async addResource(req, res) {
    try {
      const fileUrl = req.file ? `/uploads/syllabus/${req.file.filename}` : req.body.fileUrl;
      if (!fileUrl) return res.status(400).json({ success: false, message: 'File or URL is required' });
      const resource = await syllabusRepo.addResource(req.tenant.id, req.params.planId, {
        titleEn: req.body.titleEn || 'Syllabus Handout',
        titleBn: req.body.titleBn,
        resourceType: req.file ? 'PDF' : 'LINK',
        fileUrl,
        fileSizeBytes: req.file ? req.file.size : null,
        uploadedBy: req.user?.fullName || 'Admin',
      });
      return res.json({ success: true, resource });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }
}

export default new SyllabusController();
