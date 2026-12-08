/**
 * Institution Control Center & Customization Settings Controller (Step 40)
 * Unified /admin/settings hub managing General Profile, Terminology,
 * Module Toggles, Exam Marking, Print/Document Studio, Messaging & RBAC.
 */

const tenantConfigService = require('../services/tenantConfig.service');
const gradingService = require('../services/gradingService');
const documentSettingsRepository = require('../repositories/documentSettings.repository');
const receiptSettingsRepository = require('../repositories/receiptSettings.repository');
const noticeRepository = require('../repositories/notice.repository');
const permissionRepository = require('../repositories/permission.repository');
const logger = require('../utils/logger');

function wantsJson(req) {
  if (req.query.format === 'json' || req.xhr) return true;
  const accept = req.headers.accept || '';
  return accept.includes('application/json') && !accept.includes('text/html');
}

class ControlCenterController {
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const [config, docSettings, receiptSettings, letterhead] = await Promise.all([
        tenantConfigService.getConfig(tenant),
        documentSettingsRepository.getSettings(tenant.id, tenant).catch(() => ({})),
        receiptSettingsRepository.getSettings(tenant.id).catch(() => ({})),
        noticeRepository.getLetterheadConfig(tenant).catch(() => ({})),
      ]);

      if (wantsJson(req)) {
        return res.json({
          success: true,
          config,
          docSettings,
          receiptSettings,
          letterhead,
        });
      }

      return res.render('admin/settings/control-center', {
        layout: 'layouts/main',
        title: `কন্ট্রোল সেন্টার ও কাস্টমাইজেশন - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'admin-settings',
        tenant,
        config,
        docSettings,
        receiptSettings,
        letterhead,
      });
    } catch (err) {
      logger.error('Error loading Control Center:', err);
      next(err);
    }
  }

  async saveGeneral(req, res) {
    try {
      const updated = await tenantConfigService.updateConfig(req.tenant, req.body);
      return res.json({
        success: true,
        config: updated,
        message: 'সাধারণ প্রোফাইল, ব্র্যান্ডিং ও পরিভাষা সফলভাবে সংরক্ষিত হয়েছে!',
      });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async saveModules(req, res) {
    try {
      const updated = await tenantConfigService.updateConfig(req.tenant, { modules: req.body });
      return res.json({
        success: true,
        config: updated,
        message: 'মডিউল ও ফিচার সুইচসমূহ সফলভাবে আপডেট হয়েছে!',
      });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async saveExamConfig(req, res) {
    try {
      const examConfig = await gradingService.saveTenantExamConfig(req.tenant, req.body);
      tenantConfigService.invalidate(req.tenant.id);
      const updated = await tenantConfigService.getConfig(req.tenant);
      return res.json({
        success: true,
        examConfig,
        config: updated,
        message: 'পরীক্ষা ও নম্বর বিভাজন সেটিংস সংরক্ষিত হয়েছে!',
      });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async saveDocumentsConfig(req, res) {
    try {
      const receiptSettings = await receiptSettingsRepository.updateSettings(req.tenant.id, req.body);
      return res.json({
        success: true,
        receiptSettings,
        message: 'প্রিন্ট ও মানি রিসিট সেটিংস সংরক্ষিত হয়েছে!',
      });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }
}

module.exports = new ControlCenterController();
