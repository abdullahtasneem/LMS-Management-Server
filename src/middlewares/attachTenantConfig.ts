/**
 * attachTenantConfig Middleware (Step 40)
 * Loads unified, cached TenantConfig per tenant_id and attaches:
 *   - req.tenantConfig
 *   - res.locals.config
 *   - res.locals.isModuleEnabled(key)
 */

import { Request, Response, NextFunction } from 'express';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const __tenantConfigSvc_mod = require('../services/tenantConfig.service');
const _tenantConfigSvc = __tenantConfigSvc_mod?.default || __tenantConfigSvc_mod;
const tenantConfigService = _tenantConfigSvc.default || _tenantConfigSvc;
import { buildSidebarMenu } from '../config/sidebarMenu';
import logger from '../utils/logger';

export async function attachTenantConfig(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const config = await tenantConfigService.getConfig(req.tenant);
    req.tenantConfig = config;
    res.locals.config = config;
    res.locals.isModuleEnabled = (key?: string): boolean => {
      if (!key) return true;
      if (!config || !config.modules) return true;
      if (config.modules[key] === undefined) return true;
      return Boolean(config.modules[key]);
    };
    res.locals.buildSidebarMenu = buildSidebarMenu;
    res.locals.term = (field: string, isBn = true): string => {
      const t = config?.terminology || {};
      if (field === 'class') return isBn ? (t.classLabelBn || 'শ্রেণি') : (t.classLabelEn || 'Class');
      if (field === 'section') return isBn ? (t.sectionLabelBn || 'শাখা') : (t.sectionLabelEn || 'Section');
      if (field === 'roll') return isBn ? (t.rollLabelBn || 'রোল নং') : (t.rollLabelEn || 'Roll No');
      if (field === 'studentId') return isBn ? (t.studentIdLabelBn || 'শিক্ষার্থী আইডি') : (t.studentIdLabelEn || 'Student ID');
      return field;
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn(`[attachTenantConfig] Fallback defaults used: ${msg}`);
    req.tenantConfig = {};
    res.locals.config = {};
    res.locals.isModuleEnabled = () => true;
    res.locals.term = (f: string) => f;
  }
  next();
}

export function requireModuleToggle(moduleKey: string, labelBn = 'মডিউল') {
  return (req: Request, res: Response, next: NextFunction) => {
    const enabled = req.tenantConfig?.modules?.[moduleKey];
    if (enabled === false) {
      if (
        req.xhr ||
        (req.headers.accept?.includes('application/json') &&
          !req.headers.accept?.includes('text/html'))
      ) {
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
