/**
 * Document Settings & ID Card Designer Repository
 * Stores per-tenant photo visibility toggles, language preferences,
 * and ID Card Designer styling & layout templates.
 */

import BaseRepository from './base.repository';
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Seed/Default Document Configurations per Institute Type
const SEED_DOCUMENT_SETTINGS = [
  {
    id: 'doc-set-school-001',
    tenantId: 'ten-school-001',
    // Photo Visibility Toggles
    showPhotoIdCard: true,
    showPhotoAdmitCard: true,
    showPhotoMarksheet: false,
    showPhotoStudentList: false,

    // Document Language Selectors
    languageIdCard: 'BILINGUAL',
    languageAdmitCard: 'BILINGUAL',
    languageTestimonial: 'BANGLA',
    languageReceipt: 'BILINGUAL',

    // ID Card Multi-Template Designer
    idCardTemplate: 'TEMPLATE_1', // Classic Modern Wave
    idCardPrimaryColor: '#4f46e5',
    idCardSecondaryColor: '#1e1b4b',
    idCardValidityYears: 1,
    idCardValidityText: '২০২৫-২০২৬ শিক্ষাবর্ষ পর্যন্ত কার্যকর (Valid until Dec 2026)',
    idCardInstructions: '১. এই কার্ডটি প্রতিষ্ঠানের সম্পত্তি, ক্যাম্পাসে সর্বদা দৃশ্যমানভাবে বহন করা বাধ্যতামূলক।\n২. কার্ডটি কোনোভাবেই হস্তান্তরযোগ্য নয়।\n৩. কার্ড হারিয়ে গেলে অবিলম্বে অফিস কর্তৃপক্ষকে অবহিত করতে হবে।',

    // Signatures & Seals
    principalSignatureUrl: '',
    instituteSealUrl: '',
    signatoryTitle: 'Principal / Headmaster',
    signatoryTitleBn: 'অধ্যক্ষ / প্রধান শিক্ষক',

    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'doc-set-college-002',
    tenantId: 'ten-college-002',
    showPhotoIdCard: true,
    showPhotoAdmitCard: true,
    showPhotoMarksheet: false,
    showPhotoStudentList: false,
    languageIdCard: 'BILINGUAL',
    languageAdmitCard: 'BILINGUAL',
    languageTestimonial: 'BILINGUAL',
    languageReceipt: 'BILINGUAL',
    idCardTemplate: 'TEMPLATE_2', // Corporate Minimalist
    idCardPrimaryColor: '#0284c7',
    idCardSecondaryColor: '#0f172a',
    idCardValidityYears: 2,
    idCardValidityText: 'HSC Session 2025-2026 (Valid until June 2027)',
    idCardInstructions: '1. This card is college property and must be worn inside campus.\n2. Non-transferable.\n3. Report lost cards immediately to the administration office.',
    principalSignatureUrl: '',
    instituteSealUrl: '',
    signatoryTitle: 'Principal',
    signatoryTitleBn: 'অধ্যক্ষ',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'doc-set-qawmi-004',
    tenantId: 'ten-qawmi-004',
    showPhotoIdCard: true,
    showPhotoAdmitCard: false, // Optional/Off by default in traditional madrasa
    showPhotoMarksheet: false,
    showPhotoStudentList: false,
    languageIdCard: 'BANGLA',
    languageAdmitCard: 'BANGLA',
    languageTestimonial: 'BANGLA',
    languageReceipt: 'BANGLA',
    idCardTemplate: 'TEMPLATE_4', // Madrasa Islamic Geometric
    idCardPrimaryColor: '#047857',
    idCardSecondaryColor: '#022c22',
    idCardValidityYears: 1,
    idCardValidityText: '১৪৪৬-১৪৪৭ হিজরি / ২০২৫-২০২৬ শিক্ষাবর্ষ',
    idCardInstructions: '১. মাদরাসা প্রাঙ্গণে সর্বদা এই পরিচয়পত্র সাথে রাখা আবশ্যক।\n২. কার্ডটি হস্তান্তরযোগ্য নহে।\n৩. হারানো গেলে তাৎক্ষণিক মুহতামিম দপ্তরে যোগাযোগ করতে হবে।',
    principalSignatureUrl: '',
    instituteSealUrl: '',
    signatoryTitle: 'Muhtamim / Director',
    signatoryTitleBn: 'মুহতামিম / শিক্ষা সচিব',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'doc-set-alia-003',
    tenantId: 'ten-alia-003',
    showPhotoIdCard: true,
    showPhotoAdmitCard: true,
    showPhotoMarksheet: false,
    showPhotoStudentList: false,
    languageIdCard: 'BILINGUAL',
    languageAdmitCard: 'BILINGUAL',
    languageTestimonial: 'BANGLA',
    languageReceipt: 'BILINGUAL',
    idCardTemplate: 'TEMPLATE_4', // Madrasa Islamic Geometric
    idCardPrimaryColor: '#059669',
    idCardSecondaryColor: '#064e3b',
    idCardValidityYears: 1,
    idCardValidityText: '২০২৫-২০২৬ শিক্ষাবর্ষ পর্যন্ত কার্যকর',
    idCardInstructions: '১. মাদরাসায় অবস্থানকালে পরিচয়পত্র প্রদর্শন বাধ্যতামূলক।\n২. কার্ডটি কোনোভাবেই হস্তান্তরযোগ্য নয়।\n৩. হারিয়ে গেলে প্রিন্সিপাল অফিসে আবেদন করতে হবে।',
    principalSignatureUrl: '',
    instituteSealUrl: '',
    signatoryTitle: 'Principal',
    signatoryTitleBn: 'অধ্যক্ষ',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

class DocumentSettingsRepository extends BaseRepository {
  constructor() {
    super('documentSettings');
    this.memorySettings = [...SEED_DOCUMENT_SETTINGS];
  }

  /**
   * Generates intelligent default document settings based on tenant metadata
   */
  getDefaultSettings(tenantId, tenant = null) {
    const isMadrasa = tenant && (tenant.instituteType === 'QAWMI_MADRASA' || tenant.instituteType === 'ALIA_MADRASA');
    const isCollege = tenant && tenant.instituteType === 'COLLEGE';

    return {
      id: `doc-set-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      tenantId,
      showPhotoIdCard: true,
      showPhotoAdmitCard: isMadrasa ? false : true,
      showPhotoMarksheet: false,
      showPhotoStudentList: false,

      languageIdCard: isMadrasa ? 'BANGLA' : 'BILINGUAL',
      languageAdmitCard: isMadrasa ? 'BANGLA' : 'BILINGUAL',
      languageTestimonial: 'BANGLA',
      languageReceipt: 'BILINGUAL',
      languageMarksheet: 'BANGLA',

      idCardTemplate: isMadrasa ? 'TEMPLATE_4' : (isCollege ? 'TEMPLATE_2' : 'TEMPLATE_1'),
      idCardPrimaryColor: tenant?.primaryColor || (isMadrasa ? '#047857' : (isCollege ? '#0284c7' : '#4f46e5')),
      idCardSecondaryColor: tenant?.secondaryColor || (isMadrasa ? '#022c22' : '#0f172a'),
      idCardValidityYears: isCollege ? 2 : 1,
      idCardValidityText: '২০২৫-২০২৬ শিক্ষাবর্ষ পর্যন্ত কার্যকর (Valid until Dec 2026)',
      idCardInstructions: '১. এই কার্ডটি প্রতিষ্ঠানের সম্পত্তি, ক্যাম্পাসে সর্বদা দৃশ্যমানভাবে বহন করা বাধ্যতামূলক।\n২. কার্ডটি কোনোভাবেই হস্তান্তরযোগ্য নয়।\n৩. কার্ড হারিয়ে গেলে অবিলম্বে অফিস কর্তৃপক্ষকে অবহিত করতে হবে।',

      principalSignatureUrl: '',
      instituteSealUrl: '',
      signatoryTitle: isMadrasa ? 'Muhtamim / Principal' : 'Principal / Headmaster',
      signatoryTitleBn: isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক',

      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  /**
   * Get document settings for tenant (with auto-fallback to defaults)
   */
  async getSettings(tenantId, tenant = null) {
    let settings = this.memorySettings.find((s) => s.tenantId === tenantId);
    if (!settings) {
      settings = this.getDefaultSettings(tenantId, tenant);
      this.memorySettings.push(settings);
    }
    return { ...settings };
  }

  /**
   * Save / Update document settings
   */
  async saveSettings(tenantId, updateData) {
    let settings = this.memorySettings.find((s) => s.tenantId === tenantId);
    if (!settings) {
      settings = this.getDefaultSettings(tenantId);
      this.memorySettings.push(settings);
    }

    const parseBool = (val) => val === true || val === 'true' || val === 'on' || val === 1 || val === '1';

    if (updateData.showPhotoIdCard !== undefined) {
      settings.showPhotoIdCard = parseBool(updateData.showPhotoIdCard);
    }
    if (updateData.showPhotoAdmitCard !== undefined) {
      settings.showPhotoAdmitCard = parseBool(updateData.showPhotoAdmitCard);
    }
    if (updateData.showPhotoMarksheet !== undefined) {
      settings.showPhotoMarksheet = parseBool(updateData.showPhotoMarksheet);
    }
    if (updateData.showPhotoStudentList !== undefined) {
      settings.showPhotoStudentList = parseBool(updateData.showPhotoStudentList);
    }

    if (updateData.languageIdCard) settings.languageIdCard = updateData.languageIdCard;
    if (updateData.languageAdmitCard) settings.languageAdmitCard = updateData.languageAdmitCard;
    if (updateData.languageTestimonial) settings.languageTestimonial = updateData.languageTestimonial;
    if (updateData.languageReceipt) settings.languageReceipt = updateData.languageReceipt;
    if (updateData.languageMarksheet) settings.languageMarksheet = updateData.languageMarksheet;

    if (updateData.idCardTemplate) settings.idCardTemplate = updateData.idCardTemplate;
    if (updateData.idCardPrimaryColor) settings.idCardPrimaryColor = updateData.idCardPrimaryColor;
    if (updateData.idCardSecondaryColor) settings.idCardSecondaryColor = updateData.idCardSecondaryColor;
    if (updateData.idCardValidityYears !== undefined) settings.idCardValidityYears = parseInt(updateData.idCardValidityYears, 10) || 1;
    if (updateData.idCardValidityText !== undefined) settings.idCardValidityText = updateData.idCardValidityText;
    if (updateData.idCardInstructions !== undefined) settings.idCardInstructions = updateData.idCardInstructions;

    if (updateData.principalSignatureUrl !== undefined) settings.principalSignatureUrl = updateData.principalSignatureUrl;
    if (updateData.instituteSealUrl !== undefined) settings.instituteSealUrl = updateData.instituteSealUrl;
    if (updateData.signatoryTitle) settings.signatoryTitle = updateData.signatoryTitle;
    if (updateData.signatoryTitleBn) settings.signatoryTitleBn = updateData.signatoryTitleBn;

    settings.updatedAt = new Date();
    logger.info(`[Document Settings] Updated for tenant ${tenantId} (Template: ${settings.idCardTemplate})`);
    return { ...settings };
  }

  /**
   * Reset settings to factory defaults
   */
  async resetSettings(tenantId, tenant = null) {
    const defaultSettings = this.getDefaultSettings(tenantId, tenant);
    const index = this.memorySettings.findIndex((s) => s.tenantId === tenantId);
    if (index >= 0) {
      this.memorySettings[index] = defaultSettings;
    } else {
      this.memorySettings.push(defaultSettings);
    }
    return { ...defaultSettings };
  }
}

export default new DocumentSettingsRepository();
