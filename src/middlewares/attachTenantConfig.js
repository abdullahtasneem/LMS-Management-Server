/**
 * attachTenantConfig Middleware (Step 40)
 * Loads unified, cached TenantConfig per tenant_id and attaches:
 *   - req.tenantConfig
 *   - res.locals.config
 *   - res.locals.isModuleEnabled(key)
 */

const tenantConfigService = require('../services/tenantConfig.service');
const { buildSidebarMenu } = require('../config/sidebarMenu');
const logger = require('../utils/logger');

async function attachTenantConfig(req, res, next) {
  try {
    const config = await tenantConfigService.getConfig(req.tenant);
    req.tenantConfig = config;
    res.locals.config = config;
    res.locals.isModuleEnabled = (key) => {
      if (!key) return true;
      if (!config || !config.modules) return true;
      if (config.modules[key] === undefined) return true;
      return Boolean(config.modules[key]);
    };
    // Also expose dynamic terminology shorthand for views
    res.locals.buildSidebarMenu = buildSidebarMenu;
    res.locals.term = (field, isBn = true) => {
      const t = config?.terminology || {};
      if (field === 'class') return isBn ? (t.classLabelBn || 'শ্রেণি') : (t.classLabelEn || 'Class');
      if (field === 'section') return isBn ? (t.sectionLabelBn || 'শাখা') : (t.sectionLabelEn || 'Section');
      if (field === 'roll') return isBn ? (t.rollLabelBn || 'রোল নং') : (t.rollLabelEn || 'Roll No');
      if (field === 'studentId') return isBn ? (t.studentIdLabelBn || 'শিক্ষার্থী আইডি') : (t.studentIdLabelEn || 'Student ID');
      return field;
    };
  } catch (err) {
    logger.warn(`[attachTenantConfig] Fallback defaults used: ${err.message}`);
    req.tenantConfig = {};
    res.locals.config = {};
    res.locals.isModuleEnabled = () => true;
    res.locals.term = (f) => f;
  }
  next();
}

function requireModuleToggle(moduleKey, labelBn = 'মডিউল') {
  return (req, res, next) => {
    const enabled = req.tenantConfig?.modules?.[moduleKey];
    if (enabled === false) {
      if (req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'))) {
        return res.status(403).json({
          success: false,
          code: 'MODULE_DISABLED',
          message: `এই প্রতিষ্ঠানের জন্য "${labelBn}" মডিউলটি বন্ধ (Disabled) রয়েছে।`,
        });
      }
      return res.status(403).render('errors/403', {
        layout: 'layouts/main',
        title: 'মডিউল নিষ্ক্রিয়',
        message: `এই প্রতিষ্ঠানের জন্য "${labelBn}" মডিউলটি Control Center থেকে নিষ্ক্রিয় করা হয়েছে।`,
      });
    }
    return next();
  };
}

module.exports = {
  attachTenantConfig,
  requireModuleToggle,
};
