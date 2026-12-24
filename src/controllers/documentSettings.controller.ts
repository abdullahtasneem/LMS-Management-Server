/**
 * Unified Documents & ID Card Center Controller
 * Consolidates ID Card Studio (Standard ID Card), Bulk Print, Admit Cards & Seat Plans,
 * Testimonials/TC/Certificates, and Money Receipt Settings in one tabbed module.
 */

const path = require('path');
const ejs = require('ejs');
const _documentSettingsService_mod = require('../services/documentSettings.service');

const documentSettingsService = _documentSettingsService_mod?.default || _documentSettingsService_mod;
const _idCardService_mod = require('../services/idCard.service');

const idCardService = _idCardService_mod?.default || _idCardService_mod;
const _receiptSettingsService_mod = require('../services/receiptSettings.service');

const receiptSettingsService = _receiptSettingsService_mod?.default || _receiptSettingsService_mod;
const _examRepository_mod = require('../repositories/exam.repository');

const examRepository = _examRepository_mod?.default || _examRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const CARD_RENDERER_PATH = path.join(__dirname, '../views/partials/id-cards/card-renderer.ejs');
const VALID_TABS = new Set(['id-cards', 'bulk-id-cards', 'admit-cards', 'certificates', 'receipts']);

class DocumentSettingsController {
  /**
   * Render Unified 5-Tab Documents & ID Card Center
   * Mounted at /admin/documents and aliased at /settings/document
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const requestedTab = String(req.query.tab || 'id-cards');
      const activeTab = VALID_TABS.has(requestedTab) ? requestedTab : 'id-cards';

      const [previewData, studioData, receiptData, exams] = await Promise.all([
        documentSettingsService.getPreviewData(tenant, {}, req),
        idCardService.getStudioContext(tenant, {}, req),
        receiptSettingsService.getReceiptPreview(tenant, {}, req),
        examRepository.getExams(tenant.id).catch(() => []),
      ]);

      const initialCardHtml = await ejs.renderFile(CARD_RENDERER_PATH, {
        card: studioData.previewSubject,
        tenantCtx: studioData.tenantCtx,
        config: studioData.config,
        renderSide: 'BOTH',
      });

      res.render('admin/documents/index', {
        layout: 'layouts/main',
        title: `ডকুমেন্টস ও আইডি কার্ড সেন্টার - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'admin-documents',
        activeTab,
        tenant,
        // Document Settings (Step 17)
        settings: previewData.settings,
        templates: previewData.templates,
        sampleStudent: previewData.sampleStudent,
        qrCodeDataURI: previewData.qrCodeDataURI,
        verifyUrl: previewData.verifyUrl,
        // Standard ID Card ID Card Studio (Step 29)
        idCardConfig: studioData.config,
        idCardTemplates: studioData.templates,
        palettes: studioData.palettes,
        previewSubject: studioData.previewSubject,
        studentsList: studioData.studentsList,
        staffList: studioData.staffList,
        classes: studioData.classes,
        initialCardHtml,
        // Admit Cards & Examinations
        exams: exams || [],
        // Money Receipt Print Settings (Step 18)
        receiptSettings: receiptData.settings,
        paperSizes: receiptData.paperSizes,
        receiptInvoice: receiptData.invoice,
        receiptTransaction: receiptData.transaction,
        receiptQrCodeDataURI: receiptData.qrCodeDataURI,
        receiptVerifyUrl: receiptData.verifyUrl,
      });
    } catch (error) {
      logger.error('Error rendering unified documents center:', error);
      next(error);
    }
  }

  /**
   * Save / Update Document Settings & Designer Layout
   */
  async save(req, res, next) {
    try {
      const tenant = req.tenant;
      const updatedSettings = await documentSettingsService.saveSettings(tenant.id, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'ডকুমেন্ট ও আইডি কার্ড সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
          settings: updatedSettings,
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'ডকুমেন্ট ও আইডি কার্ড সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
        };
      }

      const returnTab = req.body.returnTab && VALID_TABS.has(req.body.returnTab) ? req.body.returnTab : 'id-cards';
      const targetBase = req.baseUrl && req.baseUrl.startsWith('/admin/documents') ? '/admin/documents' : '/settings/document';
      return res.redirect(`${targetBase}?tab=${returnTab}`);
    } catch (error) {
      logger.error('Error saving document settings:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(500).json({ success: false, error: error.message });
      }
      next(error);
    }
  }

  /**
   * Live preview data endpoint
   */
  async preview(req, res, next) {
    try {
      const tenant = req.tenant;
      const overrides = {};
      if (req.query.templateId) overrides.idCardTemplate = req.query.templateId;
      if (req.query.primaryColor) overrides.idCardPrimaryColor = req.query.primaryColor;
      if (req.query.secondaryColor) overrides.idCardSecondaryColor = req.query.secondaryColor;

      const previewData = await documentSettingsService.getPreviewData(tenant, overrides, req);
      return res.json({
        success: true,
        templateId: previewData.settings?.idCardTemplate,
        ...previewData,
      });
    } catch (error) {
      logger.error('Error generating document preview:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  /**
   * Reset settings to factory defaults
   */
  async reset(req, res, next) {
    try {
      const tenant = req.tenant;
      await documentSettingsService.resetSettings(tenant.id, tenant);

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'ডকুমেন্ট সেটিংস ফ্যাক্টরি ডিফল্টে রিসেট করা হয়েছে।',
        };
      }

      const targetBase = req.baseUrl && req.baseUrl.startsWith('/admin/documents') ? '/admin/documents' : '/settings/document';
      return res.redirect(targetBase);
    } catch (error) {
      logger.error('Error resetting document settings:', error);
      next(error);
    }
  }
}

export default new DocumentSettingsController();
