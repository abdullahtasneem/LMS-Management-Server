/**
 * ID Card Configuration Repository (Step 29)
 * Stores per-tenant template choices, brand CSS colors, asset toggles,
 * card language, and granular field visibility settings.
 * Supports Prisma ORM with seamless in-memory fallback.
 */

const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const DEFAULT_FIELD_VISIBILITY = {
  roll_or_id: true,
  class_or_department: true,
  section_or_shift: true,
  father_name: true,
  mother_name: false,
  dob: true,
  blood_group: true,
  guardian_phone: true,
  address: true,
  validity_date: true,
  issue_date: true,
  code_type: 'QR_CODE', // 'QR_CODE' | 'BARCODE' | 'NONE'
};

const ID_CARD_TEMPLATES = [
  {
    id: 'TEMPLATE_1_CURVED',
    name: 'Classic Curved Crest Layout',
    nameBn: 'ক্লাসিক কার্ভড ক্রেস্ট লে-আউট',
    badge: 'Academic Crest',
    description: 'Clean white canvas with curved arched header wings, rotated edge title, rounded-rect frame, and sweeping dual-color footer wave.',
    descriptionBn: 'সাদা ক্যানভাসে কার্ভড হেডার উইংস, রোটেটেড সাইড টাইটেল, পিল ব্যাজ ও দুই-রঙা ফুটার ওয়েভ।',
    defaultColors: {
      primaryColor: '#7A2021',
      secondaryColor: '#0B1B4D',
      accentColor: '#C5A059',
      textOnPrimary: '#FFFFFF',
    },
    isDoubleSided: false,
    defaultCodeType: 'QR_CODE',
  },
  {
    id: 'TEMPLATE_2_DUAL_WAVE',
    name: 'Front & Back Two-Sided Wave',
    nameBn: 'ডাবল-সাইড ফ্রন্ট ও ব্যাক ওয়েভ',
    badge: 'Duplex ID Card',
    description: 'Double-sided front & back layout with top corner curves, circular ringed portrait, silver-gray dual waves, and full back details + QR.',
    descriptionBn: 'ফ্রন্ট এবং ব্যাক দুই পাশের পূর্ণাঙ্গ ডিজাইন—সার্কেল ফটো, ডাবল ওয়েভ ফুটার এবং পেছনে ঠিকানা ও QR ভেরিফিকেশন।',
    defaultColors: {
      primaryColor: '#2E1A5B',
      secondaryColor: '#D9D9DF',
      accentColor: '#A78BFA',
      textOnPrimary: '#FFFFFF',
    },
    isDoubleSided: true,
    defaultCodeType: 'QR_CODE',
  },
  {
    id: 'TEMPLATE_3_STRIPE_BADGE',
    name: 'Corporate Vertical Stripe & Barcode',
    nameBn: 'ভার্টিক্যাল স্ট্রাইপ ও বারকোড ব্যাজ',
    badge: 'Stripe + Barcode',
    description: '20% left vertical navy/brand sidebar with diagonal gold/white stripes, academic crest, script name, ribbon badge, and Code128 barcode.',
    descriptionBn: 'বাম পাশে ২০% ভার্টিক্যাল স্ট্রাইপ ও ডায়াগোনাল গোল্ড বর্ডার, একাডেমিক ক্রেস্ট ও স্ক্যানেবল বারকোড।',
    defaultColors: {
      primaryColor: '#102542',
      secondaryColor: '#1D6A73',
      accentColor: '#C5A059',
      textOnPrimary: '#FFFFFF',
    },
    isDoubleSided: false,
    defaultCodeType: 'BARCODE',
  },
  {
    id: 'TEMPLATE_4_BOLD_MINIMAL',
    name: 'High-Contrast Bold Brand & QR',
    nameBn: 'হাই-কনট্রাস্ট সলিড ব্র্যান্ড ও QR',
    badge: 'Bold Modern',
    description: 'Upper 68% bold brand canvas with geometric wave watermark, seamless lower white wave divider, bottom-left info, and bottom-right QR.',
    descriptionBn: 'উপরে ৬৮% বোল্ড কালার ক্যানভাস ও ওয়াটারমার্ক, নিচে সাদা ওয়েভ প্যানেলে স্পষ্ট তথ্য ও ডানদিকে QR কোড।',
    defaultColors: {
      primaryColor: '#FFC400',
      secondaryColor: '#111827',
      accentColor: '#F59E0B',
      textOnPrimary: '#111827',
    },
    isDoubleSided: false,
    defaultCodeType: 'QR_CODE',
  },
];

const BRAND_PALETTES = [
  {
    id: 'royal_maroon',
    name: 'Royal Maroon & Navy',
    nameBn: 'রয়্যাল মেরুন ও নেভি',
    primaryColor: '#7A2021',
    secondaryColor: '#0B1B4D',
    accentColor: '#C5A059',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'deep_violet',
    name: 'Deep Royal Purple',
    nameBn: 'রয়্যাল পার্পল ও সিলভার',
    primaryColor: '#2E1A5B',
    secondaryColor: '#D9D9DF',
    accentColor: '#A78BFA',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'navy_corporate',
    name: 'Navy & Teal Gold',
    nameBn: 'নেভি ও টিল গোল্ড',
    primaryColor: '#102542',
    secondaryColor: '#1D6A73',
    accentColor: '#C5A059',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'amber_gold',
    name: 'Vibrant Amber Gold',
    nameBn: 'অ্যাম্বার গোল্ড ও ব্ল্যাক',
    primaryColor: '#FFC400',
    secondaryColor: '#111827',
    accentColor: '#F59E0B',
    textOnPrimary: '#111827',
  },
  {
    id: 'emerald_madrasa',
    name: 'Emerald Madrasa',
    nameBn: 'ইসলামিক এমারেল্ড ও গোল্ড',
    primaryColor: '#047857',
    secondaryColor: '#022C22',
    accentColor: '#D97706',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'crimson_slate',
    name: 'Ocean Slate',
    nameBn: 'ওশান স্লেট ও স্কাই',
    primaryColor: '#0F172A',
    secondaryColor: '#0284C7',
    accentColor: '#38BDF8',
    textOnPrimary: '#FFFFFF',
  },
];

/**
 * Compute optimal high-contrast text color (#FFFFFF or #111827) for a given hex background
 */
function computeContrastText(hexColor) {
  if (!hexColor || typeof hexColor !== 'string') return '#FFFFFF';
  const clean = hexColor.replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return '#FFFFFF';
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum > 0.62 ? '#111827' : '#FFFFFF';
}

function parseBool(val, fallback = false) {
  if (val === undefined || val === null) return fallback;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (['true', '1', 'on', 'yes'].includes(lower)) return true;
    if (['false', '0', 'off', 'no'].includes(lower)) return false;
  }
  return Boolean(val);
}

const SEED_CONFIGS = [
  {
    id: 'idc-school-001',
    tenantId: 'ten-school-001',
    selectedTemplate: 'TEMPLATE_1_CURVED',
    primaryColor: '#7A2021',
    secondaryColor: '#0B1B4D',
    accentColor: '#C5A059',
    textOnPrimary: '#FFFFFF',
    showInstituteLogo: true,
    showWatermarkLogo: true,
    showPrincipalSignature: true,
    headerTagline: 'EIIN: 132450 • DHANMONDI, DHAKA',
    cardLanguage: 'BN',
    instituteLogoUrl: '',
    principalSignatureUrl: '',
    signatoryTitle: 'Principal',
    signatoryTitleBn: 'অধ্যক্ষ / প্রধান শিক্ষক',
    academicSession: '2026 - 2027',
    validityDate: '31 Dec 2026',
    issueDate: '01 Jan 2026',
    instituteWebsite: 'school.rizexems.com',
    showPhoto: true,
    codeType: 'QR_CODE',
    fieldVisibility: { ...DEFAULT_FIELD_VISIBILITY },
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'idc-college-002',
    tenantId: 'ten-college-002',
    selectedTemplate: 'TEMPLATE_3_STRIPE_BADGE',
    primaryColor: '#102542',
    secondaryColor: '#1D6A73',
    accentColor: '#C5A059',
    textOnPrimary: '#FFFFFF',
    showInstituteLogo: true,
    showWatermarkLogo: true,
    showPrincipalSignature: true,
    headerTagline: 'COLLEGE CODE: 1094 • DHAKA',
    cardLanguage: 'EN',
    instituteLogoUrl: '',
    principalSignatureUrl: '',
    signatoryTitle: 'Principal',
    signatoryTitleBn: 'অধ্যক্ষ',
    academicSession: '2026 - 2027',
    validityDate: '30 Jun 2027',
    issueDate: '01 Jan 2026',
    instituteWebsite: 'college.rizexems.com',
    showPhoto: true,
    codeType: 'BARCODE',
    fieldVisibility: { ...DEFAULT_FIELD_VISIBILITY, code_type: 'BARCODE' },
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'idc-alia-003',
    tenantId: 'ten-alia-003',
    selectedTemplate: 'TEMPLATE_2_DUAL_WAVE',
    primaryColor: '#047857',
    secondaryColor: '#D9D9DF',
    accentColor: '#C5A059',
    textOnPrimary: '#FFFFFF',
    showInstituteLogo: true,
    showWatermarkLogo: true,
    showPrincipalSignature: true,
    headerTagline: 'MADRASA CODE: 40218 • DHAKA',
    cardLanguage: 'BN',
    instituteLogoUrl: '',
    principalSignatureUrl: '',
    signatoryTitle: 'Principal',
    signatoryTitleBn: 'অধ্যক্ষ',
    academicSession: '2026 - 2027',
    validityDate: '31 Dec 2026',
    issueDate: '01 Jan 2026',
    instituteWebsite: 'aliamadrasa.rizexems.com',
    showPhoto: true,
    codeType: 'QR_CODE',
    fieldVisibility: { ...DEFAULT_FIELD_VISIBILITY },
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'idc-qawmi-004',
    tenantId: 'ten-qawmi-004',
    selectedTemplate: 'TEMPLATE_4_BOLD_MINIMAL',
    primaryColor: '#047857',
    secondaryColor: '#022C22',
    accentColor: '#FACC15',
    textOnPrimary: '#FFFFFF',
    showInstituteLogo: true,
    showWatermarkLogo: true,
    showPrincipalSignature: true,
    headerTagline: 'BEFAQ CODE: 2049 • JATRABARI, DHAKA',
    cardLanguage: 'BN',
    instituteLogoUrl: '',
    principalSignatureUrl: '',
    signatoryTitle: 'Muhtamim',
    signatoryTitleBn: 'মুহতামিম',
    academicSession: '1447-48 Hijri',
    validityDate: 'Shawwal 1448',
    issueDate: '01 Jan 2026',
    instituteWebsite: 'qawmi.rizexems.com',
    showPhoto: true,
    codeType: 'QR_CODE',
    fieldVisibility: { ...DEFAULT_FIELD_VISIBILITY },
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

class IdCardConfigRepository {
  constructor() {
    this.memoryConfigs = SEED_CONFIGS.map((c) => ({
      ...c,
      fieldVisibility: { ...c.fieldVisibility },
    }));
  }

  getTemplates() {
    return ID_CARD_TEMPLATES;
  }

  getBrandPalettes() {
    return BRAND_PALETTES;
  }

  getDefaultConfig(tenantId, tenant = null) {
    const isMadrasa =
      tenant &&
      (tenant.instituteType === 'QAWMI_MADRASA' || tenant.instituteType === 'ALIA_MADRASA');
    const isCollege = tenant && tenant.instituteType === 'COLLEGE';

    const defaultTpl = isMadrasa
      ? 'TEMPLATE_4_BOLD_MINIMAL'
      : isCollege
      ? 'TEMPLATE_3_STRIPE_BADGE'
      : 'TEMPLATE_1_CURVED';

    const tplMeta = ID_CARD_TEMPLATES.find((t) => t.id === defaultTpl) || ID_CARD_TEMPLATES[0];
    const primaryColor = isMadrasa ? '#047857' : tplMeta.defaultColors.primaryColor;
    const secondaryColor = isMadrasa ? '#022C22' : tplMeta.defaultColors.secondaryColor;

    return {
      id: `idc-${tenantId}`,
      tenantId,
      selectedTemplate: defaultTpl,
      primaryColor,
      secondaryColor,
      accentColor: tplMeta.defaultColors.accentColor,
      textOnPrimary: computeContrastText(primaryColor),
      showInstituteLogo: true,
      showWatermarkLogo: true,
      showPrincipalSignature: true,
      headerTagline: tenant?.eiinNumber
        ? `EIIN: ${tenant.eiinNumber} • ${(tenant.district || 'DHAKA').toUpperCase()}`
        : `${(tenant?.district || 'DHAKA').toUpperCase()}, BANGLADESH`,
      cardLanguage: isMadrasa ? 'BN' : 'EN',
      instituteLogoUrl: tenant?.logoUrl || '',
      principalSignatureUrl: '',
      signatoryTitle: isMadrasa ? 'Muhtamim' : 'Principal',
      signatoryTitleBn: isMadrasa ? 'মুহতামিম / শিক্ষা সচিব' : 'অধ্যক্ষ / প্রধান শিক্ষক',
      academicSession: `${new Date().getFullYear()} - ${new Date().getFullYear() + 1}`,
      validityDate: `31 Dec ${new Date().getFullYear()}`,
      issueDate: `01 Jan ${new Date().getFullYear()}`,
      instituteWebsite: tenant?.website || (tenant?.subdomain ? `${tenant.subdomain}.rizexems.com` : 'www.rizexems.com'),
      showPhoto: true,
      codeType: tplMeta.defaultCodeType || 'QR_CODE',
      fieldVisibility: {
        ...DEFAULT_FIELD_VISIBILITY,
        code_type: tplMeta.defaultCodeType || 'QR_CODE',
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  normalizeConfigRecord(record, tenant = null) {
    if (!record) return this.getDefaultConfig(tenant?.id || 'default', tenant);
    const fv =
      record.fieldVisibility && typeof record.fieldVisibility === 'object'
        ? { ...DEFAULT_FIELD_VISIBILITY, ...record.fieldVisibility }
        : { ...DEFAULT_FIELD_VISIBILITY };

    const codeType = record.codeType || fv.code_type || 'QR_CODE';
    fv.code_type = codeType;

    return {
      ...record,
      selectedTemplate: record.selectedTemplate || 'TEMPLATE_1_CURVED',
      primaryColor: record.primaryColor || '#7A2021',
      secondaryColor: record.secondaryColor || '#0B1B4D',
      accentColor: record.accentColor || '#C5A059',
      textOnPrimary: record.textOnPrimary || computeContrastText(record.primaryColor || '#7A2021'),
      showInstituteLogo: record.showInstituteLogo !== false,
      showWatermarkLogo: record.showWatermarkLogo !== false,
      showPrincipalSignature: record.showPrincipalSignature !== false,
      cardLanguage: record.cardLanguage === 'EN' ? 'EN' : 'BN',
      showPhoto: record.showPhoto !== false,
      codeType,
      fieldVisibility: fv,
    };
  }

  async getConfig(tenantId, tenant = null) {
    try {
      if (prisma && prisma.idCardConfig) {
        const dbRow = await prisma.idCardConfig.findUnique({ where: { tenantId } });
        if (dbRow) {
          return this.normalizeConfigRecord(dbRow, tenant);
        }
      }
    } catch (err) {
      logger.debug(`[IdCardConfigRepository] Prisma fallback to memory: ${err.message}`);
    }

    let found = this.memoryConfigs.find((c) => c.tenantId === tenantId);
    if (!found) {
      found = this.getDefaultConfig(tenantId, tenant);
      this.memoryConfigs.push(found);
    }
    return this.normalizeConfigRecord(found, tenant);
  }

  buildMergedPayload(existing, data = {}) {
    const validTemplates = ID_CARD_TEMPLATES.map((t) => t.id);
    const selectedTemplate = validTemplates.includes(data.selectedTemplate)
      ? data.selectedTemplate
      : validTemplates.includes(data.selected_template)
      ? data.selected_template
      : existing.selectedTemplate;

    const primaryColor = data.primaryColor || data.primary_color || existing.primaryColor;
    const secondaryColor = data.secondaryColor || data.secondary_color || existing.secondaryColor;
    const accentColor = data.accentColor || data.accent_color || existing.accentColor;

    let textOnPrimary = data.textOnPrimary || data.text_on_primary;
    if (!textOnPrimary || data.autoContrast) {
      textOnPrimary = computeContrastText(primaryColor);
    }

    const incomingFv = data.fieldVisibility || data.field_visibility || {};
    const fieldVisibility = { ...DEFAULT_FIELD_VISIBILITY, ...(existing.fieldVisibility || {}) };

    Object.keys(DEFAULT_FIELD_VISIBILITY).forEach((key) => {
      if (key === 'code_type') return;
      if (incomingFv[key] !== undefined) {
        fieldVisibility[key] = parseBool(incomingFv[key], fieldVisibility[key]);
      } else if (data[key] !== undefined) {
        fieldVisibility[key] = parseBool(data[key], fieldVisibility[key]);
      }
    });

    const rawCodeType =
      data.codeType ||
      data.code_type ||
      incomingFv.code_type ||
      existing.codeType ||
      'QR_CODE';
    const codeType = ['QR_CODE', 'BARCODE', 'NONE'].includes(rawCodeType) ? rawCodeType : 'QR_CODE';
    fieldVisibility.code_type = codeType;

    const rawLang = (data.cardLanguage || data.card_language || existing.cardLanguage || 'BN').toUpperCase();
    const cardLanguage = rawLang === 'EN' ? 'EN' : 'BN';

    return {
      selectedTemplate,
      primaryColor,
      secondaryColor,
      accentColor,
      textOnPrimary,
      showInstituteLogo: parseBool(
        data.showInstituteLogo !== undefined ? data.showInstituteLogo : data.show_institute_logo,
        existing.showInstituteLogo
      ),
      showWatermarkLogo: parseBool(
        data.showWatermarkLogo !== undefined ? data.showWatermarkLogo : data.show_watermark_logo,
        existing.showWatermarkLogo
      ),
      showPrincipalSignature: parseBool(
        data.showPrincipalSignature !== undefined ? data.showPrincipalSignature : data.show_principal_signature,
        existing.showPrincipalSignature
      ),
      headerTagline:
        data.headerTagline !== undefined
          ? data.headerTagline
          : data.header_tagline !== undefined
          ? data.header_tagline
          : existing.headerTagline,
      cardLanguage,
      instituteLogoUrl:
        data.instituteLogoUrl !== undefined ? data.instituteLogoUrl : existing.instituteLogoUrl,
      principalSignatureUrl:
        data.principalSignatureUrl !== undefined
          ? data.principalSignatureUrl
          : existing.principalSignatureUrl,
      signatoryTitle: data.signatoryTitle || existing.signatoryTitle,
      signatoryTitleBn: data.signatoryTitleBn || existing.signatoryTitleBn,
      academicSession: data.academicSession || existing.academicSession,
      validityDate: data.validityDate || existing.validityDate,
      issueDate: data.issueDate || existing.issueDate,
      instituteWebsite:
        data.instituteWebsite !== undefined ? data.instituteWebsite : existing.instituteWebsite,
      showPhoto: parseBool(
        data.showPhoto !== undefined ? data.showPhoto : data.show_photo,
        existing.showPhoto
      ),
      codeType,
      fieldVisibility,
    };
  }

  async saveConfig(tenantId, updateData = {}, tenant = null) {
    const existing = await this.getConfig(tenantId, tenant);
    const merged = this.buildMergedPayload(existing, updateData);

    try {
      if (prisma && prisma.idCardConfig) {
        const savedDb = await prisma.idCardConfig.upsert({
          where: { tenantId },
          update: merged,
          create: {
            tenantId,
            ...merged,
          },
        });
        // Also mirror into memory list for consistency in hybrid/test environments
        const idx = this.memoryConfigs.findIndex((c) => c.tenantId === tenantId);
        const normalized = this.normalizeConfigRecord(savedDb, tenant);
        if (idx >= 0) this.memoryConfigs[idx] = normalized;
        else this.memoryConfigs.push(normalized);
        return normalized;
      }
    } catch (err) {
      logger.debug(`[IdCardConfigRepository] Prisma save fallback to memory: ${err.message}`);
    }

    const idx = this.memoryConfigs.findIndex((c) => c.tenantId === tenantId);
    const updated = {
      ...existing,
      ...merged,
      updatedAt: new Date(),
    };
    if (idx >= 0) {
      this.memoryConfigs[idx] = updated;
    } else {
      this.memoryConfigs.push(updated);
    }

    logger.info(`[IdCardConfig] Saved template=${updated.selectedTemplate} lang=${updated.cardLanguage} for tenant=${tenantId}`);
    return this.normalizeConfigRecord(updated, tenant);
  }

  async resetConfig(tenantId, tenant = null) {
    const defaults = this.getDefaultConfig(tenantId, tenant);
    try {
      if (prisma && prisma.idCardConfig) {
        const { id, tenantId: _t, createdAt, updatedAt, ...data } = defaults;
        await prisma.idCardConfig.upsert({
          where: { tenantId },
          update: data,
          create: { tenantId, ...data },
        });
      }
    } catch (err) {
      logger.debug(`[IdCardConfigRepository] Prisma reset fallback to memory: ${err.message}`);
    }

    const idx = this.memoryConfigs.findIndex((c) => c.tenantId === tenantId);
    if (idx >= 0) {
      this.memoryConfigs[idx] = defaults;
    } else {
      this.memoryConfigs.push(defaults);
    }
    return this.normalizeConfigRecord(defaults, tenant);
  }
}

export default new IdCardConfigRepository();
module.exports.DEFAULT_FIELD_VISIBILITY = DEFAULT_FIELD_VISIBILITY;
module.exports.ID_CARD_TEMPLATES = ID_CARD_TEMPLATES;
module.exports.BRAND_PALETTES = BRAND_PALETTES;
module.exports.computeContrastText = computeContrastText;
