/**
 * Centralized Tenant Configuration Service (Step 40)
 * Provides a cached, unified TenantConfig per tenant_id with safe defaults
 * tailored to institute_type (School, College, Alia Madrasa, Qawmi Madrasa, University).
 */

const { prisma } = require('../config/database');
const _gradingService_mod = require('./gradingService');

const gradingService = _gradingService_mod?.default || _gradingService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const configCache = new Map();
const memoryConfigs = new Map();
const CACHE_TTL_MS = 30 * 1000;

function defaultTerminology(instituteType) {
  if (instituteType === 'QAWMI_MADRASA' || instituteType === 'ALIA_MADRASA') {
    return {
      classLabelEn: 'Marhala / Class',
      classLabelBn: 'মারহালা / শ্রেণি',
      sectionLabelEn: 'Section / Halqa',
      sectionLabelBn: 'হালকা / শাখা',
      rollLabelEn: 'Roll / Dakhila',
      rollLabelBn: 'দাখিলা / রোল',
      studentIdLabelEn: 'Talib-e-Ilm ID',
      studentIdLabelBn: 'শিক্ষার্থী আইডি',
    };
  }
  if (instituteType === 'UNIVERSITY' || instituteType === 'COLLEGE') {
    return {
      classLabelEn: instituteType === 'UNIVERSITY' ? 'Semester / Program' : 'Year / Class',
      classLabelBn: instituteType === 'UNIVERSITY' ? 'সেমিস্টার / প্রোগ্রাম' : 'বর্ষ / শ্রেণি',
      sectionLabelEn: 'Batch / Section',
      sectionLabelBn: 'ব্যাচ / শাখা',
      rollLabelEn: 'Roll / Reg No',
      rollLabelBn: 'রোল / রেজিস্ট্রেশন',
      studentIdLabelEn: 'Student ID',
      studentIdLabelBn: 'শিক্ষার্থী আইডি',
    };
  }
  return {
    classLabelEn: 'Class',
    classLabelBn: 'শ্রেণি',
    sectionLabelEn: 'Section',
    sectionLabelBn: 'শাখা',
    rollLabelEn: 'Roll No',
    rollLabelBn: 'রোল নং',
    studentIdLabelEn: 'Student ID',
    studentIdLabelBn: 'শিক্ষার্থী আইডি',
  };
}

function buildDefaultTenantConfig(tenant = {}) {
  const tenantId = tenant.id || 'ten-school-001';
  const instType = tenant.instituteType || 'KINDERGARTEN_HIGH_SCHOOL';
  const isMadrasa = instType === 'QAWMI_MADRASA' || instType === 'ALIA_MADRASA';

  return {
    tenantId,
    instituteType: instType,
    defaultLanguage: 'BN',
    defaultTheme: 'LIGHT',
    primaryColor: tenant.primaryColor || '#4f46e5',
    secondaryColor: tenant.secondaryColor || '#0f172a',
    logoUrl: tenant.logoUrl || null,
    sealUrl: tenant.sealUrl || null,
    sidebarConfigJson: {
      hiddenSections: [],
      hiddenLinks: [],
      sectionOrder: ['MAIN', 'ACADEMICS', 'EXAMS', 'FINANCE', 'COMMUNICATION', 'SYSTEM'],
    },
    principalSignatureUrl: tenant.principalSignatureUrl || null,
    terminology: defaultTerminology(instType),
    modules: {
      enableAttendanceBiometric: true,
      enableHifzTracker: isMadrasa,
      enableOnlinePayments: true,
      enableWhatsappN8n: true,
      enableSmsGateway: true,
      enableMiniLms: true,
      enableAiQuestionGen: true,
      enableOtpGatePass: true,
      enablePublicWebsite: true,
    },
  };
}

function isDbDisabled() {
  return process.env.DB_DISABLED === 'true' || !prisma || !prisma.tenantConfig;
}

class TenantConfigService {
  invalidate(tenantId) {
    if (tenantId) configCache.delete(tenantId);
  }

  async getConfig(tenant) {
    const t = tenant && tenant.id ? tenant : { id: 'ten-school-001', instituteType: 'KINDERGARTEN_HIGH_SCHOOL' };
    const tenantId = t.id;

    const cached = configCache.get(tenantId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    let base;
    if (isDbDisabled()) {
      if (!memoryConfigs.has(tenantId)) {
        memoryConfigs.set(tenantId, buildDefaultTenantConfig(t));
      }
      base = memoryConfigs.get(tenantId);
    } else {
      try {
        const row = await prisma.tenantConfig.findUnique({ where: { tenantId } });
        if (row) {
          base = {
            tenantId,
            instituteType: t.instituteType || 'KINDERGARTEN_HIGH_SCHOOL',
            defaultLanguage: row.defaultLanguage || 'BN',
            defaultTheme: row.defaultTheme || 'LIGHT',
            primaryColor: row.primaryColor || t.primaryColor || '#4f46e5',
            secondaryColor: row.secondaryColor || '#0f172a',
            logoUrl: row.logoUrl || t.logoUrl || null,
            sealUrl: row.sealUrl || null,
            principalSignatureUrl: row.principalSignatureUrl || null,
            terminology: { ...defaultTerminology(t.instituteType), ...(row.terminologyJson || {}) },
            modules: {
              enableAttendanceBiometric: row.enableAttendanceBiometric !== false,
              enableHifzTracker: Boolean(row.enableHifzTracker),
              enableOnlinePayments: row.enableOnlinePayments !== false,
              enableWhatsappN8n: row.enableWhatsappN8n !== false,
              enableSmsGateway: row.enableSmsGateway !== false,
              enableMiniLms: row.enableMiniLms !== false,
              enableAiQuestionGen: row.enableAiQuestionGen !== false,
              enableOtpGatePass: row.enableOtpGatePass !== false,
              enablePublicWebsite: row.enablePublicWebsite !== false,
            },
          };
        } else {
          base = buildDefaultTenantConfig(t);
        }
      } catch (err) {
        logger.warn(`[TenantConfig] Memory fallback getConfig: ${err.message}`);
        if (!memoryConfigs.has(tenantId)) {
          memoryConfigs.set(tenantId, buildDefaultTenantConfig(t));
        }
        base = memoryConfigs.get(tenantId);
      }
    }

    // Attach sub-domain exam config cleanly
    const examConfig = await gradingService.getTenantExamConfig(t).catch(() => ({}));
    const fullConfig = { ...base, examConfig };

    configCache.set(tenantId, { value: fullConfig, expiresAt: Date.now() + CACHE_TTL_MS });
    return fullConfig;
  }

  async updateConfig(tenant, input = {}) {
    const t = tenant && tenant.id ? tenant : { id: 'ten-school-001' };
    const tenantId = t.id;
    const current = await this.getConfig(t);
    const toBool = (v, fb) => (v === undefined ? fb : (v === true || v === 'true' || v === 'on' || v === '1'));

    const modIn = input.modules || input;
    const termIn = input.terminology || input;

    const updated = {
      ...current,
      defaultLanguage: input.defaultLanguage || current.defaultLanguage,
      defaultTheme: input.defaultTheme || current.defaultTheme,
      primaryColor: input.primaryColor || current.primaryColor,
      secondaryColor: input.secondaryColor || current.secondaryColor,
      logoUrl: input.logoUrl !== undefined ? input.logoUrl : current.logoUrl,
      sealUrl: input.sealUrl !== undefined ? input.sealUrl : current.sealUrl,
      principalSignatureUrl: input.principalSignatureUrl !== undefined ? input.principalSignatureUrl : current.principalSignatureUrl,
      terminology: {
        classLabelEn: termIn.classLabelEn || current.terminology.classLabelEn,
        classLabelBn: termIn.classLabelBn || current.terminology.classLabelBn,
        sectionLabelEn: termIn.sectionLabelEn || current.terminology.sectionLabelEn,
        sectionLabelBn: termIn.sectionLabelBn || current.terminology.sectionLabelBn,
        rollLabelEn: termIn.rollLabelEn || current.terminology.rollLabelEn,
        rollLabelBn: termIn.rollLabelBn || current.terminology.rollLabelBn,
        studentIdLabelEn: termIn.studentIdLabelEn || current.terminology.studentIdLabelEn,
        studentIdLabelBn: termIn.studentIdLabelBn || current.terminology.studentIdLabelBn,
      },
      modules: {
        enableAttendanceBiometric: toBool(modIn.enableAttendanceBiometric, current.modules.enableAttendanceBiometric),
        enableHifzTracker: toBool(modIn.enableHifzTracker, current.modules.enableHifzTracker),
        enableOnlinePayments: toBool(modIn.enableOnlinePayments, current.modules.enableOnlinePayments),
        enableWhatsappN8n: toBool(modIn.enableWhatsappN8n, current.modules.enableWhatsappN8n),
        enableSmsGateway: toBool(modIn.enableSmsGateway, current.modules.enableSmsGateway),
        enableMiniLms: toBool(modIn.enableMiniLms, current.modules.enableMiniLms),
        enableAiQuestionGen: toBool(modIn.enableAiQuestionGen, current.modules.enableAiQuestionGen),
        enableOtpGatePass: toBool(modIn.enableOtpGatePass, current.modules.enableOtpGatePass),
        enablePublicWebsite: toBool(modIn.enablePublicWebsite, current.modules.enablePublicWebsite),
      },
    };

    memoryConfigs.set(tenantId, updated);
    this.invalidate(tenantId);

    if (!isDbDisabled()) {
      try {
        await prisma.tenantConfig.upsert({
          where: { tenantId },
          create: {
            tenantId,
            defaultLanguage: updated.defaultLanguage,
            defaultTheme: updated.defaultTheme,
            primaryColor: updated.primaryColor,
            secondaryColor: updated.secondaryColor,
            logoUrl: updated.logoUrl,
            sealUrl: updated.sealUrl,
            principalSignatureUrl: updated.principalSignatureUrl,
            terminologyJson: updated.terminology,
            ...updated.modules,
          },
          update: {
            defaultLanguage: updated.defaultLanguage,
            defaultTheme: updated.defaultTheme,
            primaryColor: updated.primaryColor,
            secondaryColor: updated.secondaryColor,
            logoUrl: updated.logoUrl,
            sealUrl: updated.sealUrl,
            principalSignatureUrl: updated.principalSignatureUrl,
            terminologyJson: updated.terminology,
            ...updated.modules,
          },
        });
      } catch (err) {
        logger.warn(`[TenantConfig] DB upsert skipped: ${err.message}`);
      }
    }

    return this.getConfig(t);
  }
}

export default new TenantConfigService();
