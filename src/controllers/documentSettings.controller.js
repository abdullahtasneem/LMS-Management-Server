/**
 * Document Customization & ID Card Template Designer Controller
 */

const documentSettingsService = require('../services/documentSettings.service');
const logger = require('../utils/logger');

class DocumentSettingsController {
  /**
   * Render Document & ID Card Designer Settings Console
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const previewData = await documentSettingsService.getPreviewData(tenant, {}, req);

      res.render('settings/document/index', {
        layout: 'layouts/main',
        title: `ডকুমেন্ট ও আইডি কার্ড কাস্টমাইজেশন - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'settings-document',
        tenant,
        settings: previewData.settings,
        templates: previewData.templates,
        sampleStudent: previewData.sampleStudent,
        qrCodeDataURI: previewData.qrCodeDataURI,
        verifyUrl: previewData.verifyUrl,
      });
    } catch (error) {
      logger.error('Error rendering document settings:', error);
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

      res.redirect('/settings/document');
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

      res.redirect('/settings/document');
    } catch (error) {
      logger.error('Error resetting document settings:', error);
      next(error);
    }
  }
}

module.exports = new DocumentSettingsController();
