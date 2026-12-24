/**
 * Money Receipt Settings & Field Customizer Controller
 */

const _receiptSettingsService_mod = require('../services/receiptSettings.service');


const receiptSettingsService = _receiptSettingsService_mod?.default || _receiptSettingsService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class ReceiptSettingsController {
  /**
   * Render Money Receipt Settings Console
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const previewData = await receiptSettingsService.getReceiptPreview(tenant, {}, req);

      res.render('settings/receipt/index', {
        layout: 'layouts/main',
        title: `মানি রিসিট ও প্রিন্ট সেটিংস - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'settings-receipt',
        tenant,
        settings: previewData.settings,
        paperSizes: previewData.paperSizes,
        invoice: previewData.invoice,
        transaction: previewData.transaction,
        qrCodeDataURI: previewData.qrCodeDataURI,
        verifyUrl: previewData.verifyUrl,
        flash: req.session?.flash || null,
      });

      if (req.session?.flash) delete req.session.flash;
    } catch (error) {
      logger.error('Error rendering receipt settings:', error);
      next(error);
    }
  }

  /**
   * Save / Update Receipt Settings
   */
  async save(req, res, next) {
    try {
      const tenant = req.tenant;
      const updatedSettings = await receiptSettingsService.saveSettings(tenant.id, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'মানি রিসিট সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
          settings: updatedSettings,
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'মানি রিসিট সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
        };
      }

      if ((req.body && req.body.returnTab === 'receipts') || (req.query && req.query.returnTab === 'receipts')) {
        return res.redirect('/admin/documents?tab=receipts');
      }
      res.redirect('/settings/receipt');
    } catch (error) {
      logger.error('Error saving receipt settings:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(500).json({ success: false, error: error.message });
      }
      next(error);
    }
  }

  /**
   * Reset settings to factory defaults
   */
  async reset(req, res, next) {
    try {
      const tenant = req.tenant;
      await receiptSettingsService.resetSettings(tenant.id, tenant);

      if (req.session) {
        req.session.flash = {
          type: 'info',
          message: 'মানি রিসিট সেটিংস ফ্যাক্টরি ডিফল্টে রিসেট করা হয়েছে।',
        };
      }

      if ((req.body && req.body.returnTab === 'receipts') || (req.query && req.query.returnTab === 'receipts')) {
        return res.redirect('/admin/documents?tab=receipts');
      }
      res.redirect('/settings/receipt');
    } catch (error) {
      logger.error('Error resetting receipt settings:', error);
      next(error);
    }
  }

  /**
   * Live preview data endpoint
   */
  async preview(req, res, next) {
    try {
      const tenant = req.tenant;
      const previewData = await receiptSettingsService.getReceiptPreview(tenant, req.query, req);
      return res.json({
        success: true,
        paperSize: previewData.settings?.paperSize,
        ...previewData,
      });
    } catch (error) {
      logger.error('Error generating receipt preview:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }
}

export default new ReceiptSettingsController();
