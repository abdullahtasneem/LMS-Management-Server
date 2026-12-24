/**
 * AI Question & Lesson Plan Generator Controller
 */

const _aiGeneratorService_mod = require('../services/ai/aiGenerator.service');


const aiGeneratorService = _aiGeneratorService_mod?.default || _aiGeneratorService_mod;
const _aiGeneratorRepository_mod = require('../repositories/aiGenerator.repository');

const aiGeneratorRepository = _aiGeneratorRepository_mod?.default || _aiGeneratorRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class AiGeneratorController {
  async index(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const type = req.query.type || '';
      const list = await aiGeneratorRepository.listGenerations(tenantId, { type });

      res.render('ai-generator/index', {
        title: 'AI প্রশ্নপত্র ও লেসন প্ল্যান জেনারেটর',
        activeMenu: 'ai-generator',
        generations: list,
        currentFilter: type,
        apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
      });
    } catch (err) {
      logger.error(`Error in AiGeneratorController.index: ${err.message}`);
      next(err);
    }
  }

  async generate(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const {
        type,
        classLevel,
        subject,
        chapterTopic,
        questionCategory,
        curriculum,
        difficulty,
        totalMarks,
        durationMinutes,
        numQuestions,
        customPrompt,
      } = req.body;

      if (!classLevel || !subject || !chapterTopic) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(400).json({ success: false, message: 'শ্রেণি, বিষয় এবং অধ্যায়ের নাম আবশ্যক।' });
        }
        req.session.flash = { error: 'শ্রেণি, বিষয় এবং অধ্যায়ের নাম আবশ্যক।' };
        return res.redirect('/ai-generator');
      }

      const generated = await aiGeneratorService.generate({
        tenantId,
        tenant: req.tenant,
        type: type || 'QUESTION_PAPER',
        classLevel,
        subject,
        chapterTopic,
        questionCategory: questionCategory || 'CQ',
        curriculum: curriculum || 'NCTB_BANGLA',
        difficulty: difficulty || 'MEDIUM',
        totalMarks: parseInt(totalMarks || 50, 10),
        durationMinutes: parseInt(durationMinutes || 120, 10),
        numQuestions: parseInt(numQuestions || 3, 10),
        customPrompt,
      });

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, data: generated });
      }

      req.session.flash = { success: 'AI দ্বারা নতুন পাঠ/প্রশ্নপত্র সফলভাবে প্রস্তুত হয়েছে!' };
      res.redirect(`/ai-generator/${generated.id}`);
    } catch (err) {
      logger.error(`Error in AiGeneratorController.generate: ${err.message}`);
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(500).json({ success: false, message: err.message });
      }
      next(err);
    }
  }

  async show(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { id } = req.params;
      const item = await aiGeneratorRepository.findById(tenantId, id);

      if (!item) {
        req.session = req.session || {};
        req.session.flash = { error: 'ডকুমেন্টটি খুঁজে পাওয়া যায়নি।' };
        return res.redirect('/ai-generator');
      }

      res.render('ai-generator/view', {
        title: item.title,
        activeMenu: 'ai-generator',
        item,
      });
    } catch (err) {
      logger.error(`Error in AiGeneratorController.show: ${err.message}`);
      next(err);
    }
  }

  async print(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { id } = req.params;
      const item = await aiGeneratorRepository.findById(tenantId, id);

      if (!item) {
        req.session = req.session || {};
        req.session.flash = { error: 'ডকুমেন্টটি খুঁজে পাওয়া যায়নি।' };
        return res.redirect('/ai-generator');
      }

      res.render('ai-generator/print', {
        layout: false, // Clean printable layout without sidebars
        item,
        tenant: req.tenant,
      });
    } catch (err) {
      logger.error(`Error in AiGeneratorController.print: ${err.message}`);
      next(err);
    }
  }

  async delete(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { id } = req.params;
      await aiGeneratorRepository.delete(tenantId, id);

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true });
      }

      req.session.flash = { success: 'সফলভাবে মুছে ফেলা হয়েছে।' };
      res.redirect('/ai-generator');
    } catch (err) {
      logger.error(`Error in AiGeneratorController.delete: ${err.message}`);
      next(err);
    }
  }
}

export default new AiGeneratorController();
