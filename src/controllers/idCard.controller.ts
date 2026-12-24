/**
 * Multi-Template Brand-Customizable ID Card Engine Controller (Step 29)
 * Handles Live Visual Studio, Real-Time Preview Fragment Rendering,
 * Configuration Save/Reset, Single Card Print, and A4 Bulk Print Generation.
 */

const path = require('path');
const ejs = require('ejs');
const _idCardConfigRepository_mod = require('../repositories/idCardConfig.repository');

const idCardConfigRepository = _idCardConfigRepository_mod?.default || _idCardConfigRepository_mod;
const _idCardService_mod = require('../services/idCard.service');

const idCardService = _idCardService_mod?.default || _idCardService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const CARD_RENDERER_PATH = path.join(__dirname, '../views/partials/id-cards/card-renderer.ejs');

class IdCardController {
  /**
   * GET /admin/id-cards
   * Renders the Live Visual Studio & Customizer Console
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const studioData = await idCardService.getStudioContext(tenant, {}, req);

      const previewHtml = await ejs.renderFile(CARD_RENDERER_PATH, {
        card: studioData.previewSubject,
        tenantCtx: studioData.tenantCtx,
        config: studioData.config,
        renderSide: 'BOTH',
      });

      res.render('admin/id-cards/index', {
        layout: 'layouts/main',
        title: `আইডি কার্ড স্টুডিও ও বাল্ক প্রিন্ট - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'id-cards',
        tenant,
        ...studioData,
        initialPreviewHtml: previewHtml,
      });
    } catch (err) {
      logger.error('[IdCardController] index error:', err);
      next(err);
    }
  }

  /**
   * POST/PUT /admin/id-cards/config
   * Saves tenant ID card configuration (supports JSON AJAX + standard form POST)
   */
  async saveConfig(req, res, next) {
    try {
      const tenant = req.tenant;
      const saved = await idCardConfigRepository.saveConfig(tenant.id, req.body, tenant);

      if (req.xhr || req.headers.accept?.includes('application/json') || req.is('application/json')) {
        return res.json({
          success: true,
          message: 'আইডি কার্ড ডিজাইন ও কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে।',
          config: saved,
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'আইডি কার্ড ডিজাইন সফলভাবে সংরক্ষিত হয়েছে।',
        };
      }
      return res.redirect('/admin/id-cards');
    } catch (err) {
      logger.error('[IdCardController] saveConfig error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(500).json({ success: false, message: err.message });
      }
      next(err);
    }
  }

  /**
   * POST /admin/id-cards/config/reset
   */
  async resetConfig(req, res, next) {
    try {
      const tenant = req.tenant;
      const reset = await idCardConfigRepository.resetConfig(tenant.id, tenant);

      if (req.xhr || req.headers.accept?.includes('application/json') || req.is('application/json')) {
        return res.json({
          success: true,
          message: 'ডিফল্ট ডিজাইনে রিসেট করা হয়েছে।',
          config: reset,
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'আইডি কার্ড ডিজাইন ফ্যাক্টরি ডিফল্টে রিসেট করা হয়েছে।',
        };
      }
      return res.redirect('/admin/id-cards');
    } catch (err) {
      logger.error('[IdCardController] resetConfig error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(500).json({ success: false, message: err.message });
      }
      next(err);
    }
  }

  /**
   * GET/POST /admin/id-cards/preview
   * Returns rendered Standard ID Card HTML fragment + normalized preview metadata for live Studio updates
   */
  async preview(req, res, next) {
    try {
      const tenant = req.tenant;
      const payload = req.method === 'POST' ? (req.body || {}) : (req.query || {});
      const renderSide = payload.renderSide || 'BOTH';

      const studioData = await idCardService.getStudioContext(tenant, payload, req);
      const html = await ejs.renderFile(CARD_RENDERER_PATH, {
        card: studioData.previewSubject,
        tenantCtx: studioData.tenantCtx,
        config: studioData.config,
        renderSide,
      });

      return res.json({
        success: true,
        selectedTemplate: studioData.config.selectedTemplate,
        config: studioData.config,
        card: {
          id: studioData.previewSubject.id,
          idCode: studioData.previewSubject.idCode,
          displayName: studioData.previewSubject.displayName,
          entityType: studioData.previewSubject.entityType,
        },
        html,
      });
    } catch (err) {
      logger.error('[IdCardController] preview error:', err);
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * GET /admin/id-cards/student/:id
   * Printable Standard ID Card card for a single student
   */
  async printStudent(req, res, next) {
    try {
      const tenant = req.tenant;
      const overrides = {};
      if (req.query.template) overrides.selectedTemplate = req.query.template;
      if (req.query.lang) overrides.cardLanguage = req.query.lang;

      const data = await idCardService.getSingleCardPayload(
        tenant,
        'STUDENT',
        req.params.id,
        overrides,
        req
      );

      res.render('admin/id-cards/single-print', {
        layout: false,
        title: `ID Card - ${data.card.fullName} (${data.card.idCode})`,
        tenant,
        ...data,
        renderSide: req.query.side || 'BOTH',
      });
    } catch (err) {
      logger.error('[IdCardController] printStudent error:', err);
      next(err);
    }
  }

  /**
   * GET /admin/id-cards/staff/:id
   * Printable Standard ID Card card for a single teacher or non-teaching staff
   */
  async printStaff(req, res, next) {
    try {
      const tenant = req.tenant;
      const overrides = {};
      if (req.query.template) overrides.selectedTemplate = req.query.template;
      if (req.query.lang) overrides.cardLanguage = req.query.lang;

      const data = await idCardService.getSingleCardPayload(
        tenant,
        'STAFF',
        req.params.id,
        overrides,
        req
      );

      res.render('admin/id-cards/single-print', {
        layout: false,
        title: `Staff ID Card - ${data.card.fullName} (${data.card.idCode})`,
        tenant,
        ...data,
        renderSide: req.query.side || 'BOTH',
      });
    } catch (err) {
      logger.error('[IdCardController] printStaff error:', err);
      next(err);
    }
  }

  /**
   * GET/POST /admin/id-cards/bulk-print
   * Generates A4 Bulk Print Sheet (Standard ID Card grid with crop marks & @media print optimization)
   */
  async bulkPrint(req, res, next) {
    try {
      const tenant = req.tenant;
      const source = req.method === 'POST' ? { ...req.query, ...req.body } : req.query;

      let ids = source.ids || source.studentIds || source.staffIds || null;
      if (typeof ids === 'string' && ids.trim()) {
        ids = ids.split(',').map((s) => s.trim()).filter(Boolean);
      } else if (!Array.isArray(ids)) {
        ids = null;
      }

      const filters = {
        entityType: source.entityType === 'STAFF' ? 'STAFF' : 'STUDENT',
        classId: source.classId || '',
        sectionId: source.sectionId || '',
        category: source.category || 'ALL',
        search: source.search || '',
        templateOverride: source.template || '',
        side: source.side === 'BOTH' ? 'BOTH' : 'FRONT',
        showCropMarks: source.cropMarks !== 'false',
        ids,
      };

      const bulkData = await idCardService.getBulkPrintPayload(tenant, filters, req);

      res.render('admin/id-cards/bulk-print', {
        layout: false,
        title: `A4 Bulk ID Cards (${bulkData.totalCount}) - ${tenant.nameBn || tenant.name}`,
        tenant,
        ...bulkData,
      });
    } catch (err) {
      logger.error('[IdCardController] bulkPrint error:', err);
      next(err);
    }
  }
}

export default new IdCardController();
