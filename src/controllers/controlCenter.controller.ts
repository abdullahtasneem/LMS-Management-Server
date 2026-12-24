/**
 * Institution Control Center & Customization Settings Controller (Step 40)
 * Unified /admin/settings hub managing General Profile, Terminology,
 * Module Toggles, Exam Marking, Print/Document Studio, Messaging & RBAC.
 */

const _tenantConfigService_mod = require('../services/tenantConfig.service');


const tenantConfigService = _tenantConfigService_mod?.default || _tenantConfigService_mod;
const _shiftEngine_mod = require('../services/shiftEngine.service');

const shiftEngine = _shiftEngine_mod?.default || _shiftEngine_mod;
const _gradingService_mod = require('../services/gradingService');

const gradingService = _gradingService_mod?.default || _gradingService_mod;
const _documentSettingsRepository_mod = require('../repositories/documentSettings.repository');

const documentSettingsRepository = _documentSettingsRepository_mod?.default || _documentSettingsRepository_mod;
const _receiptSettingsRepository_mod = require('../repositories/receiptSettings.repository');

const receiptSettingsRepository = _receiptSettingsRepository_mod?.default || _receiptSettingsRepository_mod;
const _noticeRepository_mod = require('../repositories/notice.repository');

const noticeRepository = _noticeRepository_mod?.default || _noticeRepository_mod;
const _permissionRepository_mod = require('../repositories/permission.repository');

const permissionRepository = _permissionRepository_mod?.default || _permissionRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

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

  async saveShifts(req, res) {
    try {
      const { shifts, devices } = req.body || {};
      // Upsert shifts
      if (shifts && Array.isArray(shifts)) {
        for (const shift of shifts) {
          await shiftEngine.createShift(shift);
        }
      }
      // Upsert devices
      if (devices && Array.isArray(devices)) {
        for (const device of devices) {
          await shiftEngine.createDevice(device);
        }
      }
      return res.json({
        success: true,
        message: 'শিফট ও ডিভাইস সেটিংস সফলভাবে সংরক্ষিত!',
      });
    } catch (err) {
      logger.error('Error saving shifts/devices:', err);
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async listCustomFields(req, res) {
    const _customFieldService_mod = require('../services/customField.service');

    const customFieldService = _customFieldService_mod?.default || _customFieldService_mod;
    const fields = await customFieldService.listFields(req.tenant.id, req.query.entityType || null);
    return res.json({ success: true, fields });
  }

  async createCustomField(req, res) {
    try {
      const _customFieldService_mod = require('../services/customField.service');

      const customFieldService = _customFieldService_mod?.default || _customFieldService_mod;
      const field = await customFieldService.createField(req.tenant.id, req.body);
      return res.status(201).json({ success: true, field, message: 'কাস্টম প্রোফাইল ফিল্ড তৈরি হয়েছে।' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async deleteCustomField(req, res) {
    const _customFieldService_mod = require('../services/customField.service');

    const customFieldService = _customFieldService_mod?.default || _customFieldService_mod;
    await customFieldService.deleteField(req.tenant.id, req.params.id);
    return res.json({ success: true, message: 'কাস্টম প্রোফাইল ফিল্ড মুছে ফেলা হয়েছে।' });
  }

  async saveSidebarConfig(req, res) {
    try {
      const updated = await tenantConfigService.saveTenantConfig(req.tenant, {
        sidebarConfigJson: req.body.sidebarConfigJson || req.body,
      });
      return res.json({ success: true, sidebarConfigJson: updated.sidebarConfigJson, message: 'মেনু কাস্টমাইজেশন সংরক্ষিত হয়েছে।' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }
}

export default new ControlCenterController();
