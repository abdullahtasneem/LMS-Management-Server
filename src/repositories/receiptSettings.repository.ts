/**
 * Money Receipt Settings & Print Configuration Repository
 * Stores per-tenant paper size, field visibility toggles,
 * and custom receipt footer notes & signatures.
 */

import BaseRepository from './base.repository';
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Seed/Default Receipt Configurations per Tenant
const SEED_RECEIPT_SETTINGS = [
  {
    id: 'rc-set-school-001',
    tenantId: 'ten-school-001',
    paperSize: 'THERMAL_80MM', // Default POS Roll
    showStudentPhoto: false,
    showGuardianName: true,
    showClassRoll: true,
    showPreviousDue: true,
    showPaymentMethod: true,
    showCollectedBy: true,
    showQrCode: true,
    enableDualCopy: true,
    customFooterNote: 'Paid fees are non-refundable / জমাকৃত ফি কোনো অবস্থাতেই অফেরতযোগ্য নয়।',
    customNote: 'ধন্যবাদ! সফটওয়্যার পরিচালনায় RizeX EduCloud.',
    principalSignatureUrl: '',
    cashierSignatureUrl: '',
    instituteSealUrl: '',
    signatoryTitle: 'Accountant',
    signatoryTitleBn: 'হিসাবরক্ষক / ক্যাশিয়ার',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'rc-set-college-002',
    tenantId: 'ten-college-002',
    paperSize: 'HALF_A4', // Default Office Voucher
    showStudentPhoto: false,
    showGuardianName: true,
    showClassRoll: true,
    showPreviousDue: true,
    showPaymentMethod: true,
    showCollectedBy: true,
    showQrCode: true,
    enableDualCopy: true,
    customFooterNote: 'Please preserve this receipt for HSC Board Examination registration.',
    customNote: 'Thank you for choosing RizeX City College.',
    principalSignatureUrl: '',
    cashierSignatureUrl: '',
    instituteSealUrl: '',
    signatoryTitle: 'Accounts Officer',
    signatoryTitleBn: 'হিসাব কর্মকর্তা',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'rc-set-qawmi-004',
    tenantId: 'ten-qawmi-004',
    paperSize: 'THERMAL_80MM',
    showStudentPhoto: false,
    showGuardianName: true,
    showClassRoll: true,
    showPreviousDue: true,
    showPaymentMethod: true,
    showCollectedBy: true,
    showQrCode: true,
    enableDualCopy: true,
    customFooterNote: 'আল্লাহ আপনার দান ও মেস খোরাকি কবুল করুন। জাযাকাল্লাহু খাইরান।',
    customNote: 'মাদরাসা হিসাব বিভাগ, ঢাকা।',
    principalSignatureUrl: '',
    cashierSignatureUrl: '',
    instituteSealUrl: '',
    signatoryTitle: 'Treasurer / Cashier',
    signatoryTitleBn: 'খাজাঞ্চি / ক্যাশিয়ার',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'rc-set-alia-003',
    tenantId: 'ten-alia-003',
    paperSize: 'HALF_A4',
    showStudentPhoto: false,
    showGuardianName: true,
    showClassRoll: true,
    showPreviousDue: true,
    showPaymentMethod: true,
    showCollectedBy: true,
    showQrCode: true,
    enableDualCopy: true,
    customFooterNote: 'জমাকৃত ফি কোনো অবস্থাতেই অফেরতযোগ্য নয়। রসিদটি সযত্নে সংরক্ষণ করুন।',
    customNote: 'বায়তুল হিকমাহ মডেল কামিল মাদরাসা হিসাব দপ্তর।',
    principalSignatureUrl: '',
    cashierSignatureUrl: '',
    instituteSealUrl: '',
    signatoryTitle: 'Accounts Officer',
    signatoryTitleBn: 'হিসাবরক্ষক',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

class ReceiptSettingsRepository extends BaseRepository {
  constructor() {
    super('receiptSettings');
    this.memorySettings = [...SEED_RECEIPT_SETTINGS];
  }

  /**
   * Generates default receipt settings based on tenant institute type
   */
  getDefaultSettings(tenantId, tenant = null) {
    const isCollege = tenant && tenant.instituteType === 'COLLEGE';
    const isMadrasa = tenant && (tenant.instituteType === 'QAWMI_MADRASA' || tenant.instituteType === 'ALIA_MADRASA');

    return {
      id: `rc-set-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      tenantId,
      paperSize: isCollege ? 'HALF_A4' : 'THERMAL_80MM',
      showStudentPhoto: false,
      showGuardianName: true,
      showClassRoll: true,
      showPreviousDue: true,
      showPaymentMethod: true,
      showCollectedBy: true,
      showQrCode: true,
      enableDualCopy: true,
      customFooterNote: isMadrasa
        ? 'আল্লাহ আপনার দান ও ফি কবুল করুন। জাযাকাল্লাহু খাইরান।'
        : 'Paid fees are non-refundable / জমাকৃত ফি কোনো অবস্থাতেই অফেরতযোগ্য নয়।',
      customNote: 'ধন্যবাদ! সফটওয়্যার পরিচালনায় RizeX EduCloud.',
      principalSignatureUrl: '',
      cashierSignatureUrl: '',
      instituteSealUrl: '',
      signatoryTitle: isMadrasa ? 'Treasurer / Cashier' : 'Accountant',
      signatoryTitleBn: isMadrasa ? 'খাজাঞ্চি / ক্যাশিয়ার' : 'হিসাবরক্ষক / ক্যাশিয়ার',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  /**
   * Get receipt settings for a tenant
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
   * Update receipt settings
   */
  async saveSettings(tenantId, updateData) {
    let settings = this.memorySettings.find((s) => s.tenantId === tenantId);
    if (!settings) {
      settings = this.getDefaultSettings(tenantId);
      this.memorySettings.push(settings);
    }

    const parseBool = (val) => val === true || val === 'true' || val === 'on' || val === 1 || val === '1';

    if (updateData.paperSize) settings.paperSize = updateData.paperSize;

    // Field visibility toggles
    if (updateData.showStudentPhoto !== undefined) settings.showStudentPhoto = parseBool(updateData.showStudentPhoto);
    if (updateData.showGuardianName !== undefined) settings.showGuardianName = parseBool(updateData.showGuardianName);
    if (updateData.showClassRoll !== undefined) settings.showClassRoll = parseBool(updateData.showClassRoll);
    if (updateData.showPreviousDue !== undefined) settings.showPreviousDue = parseBool(updateData.showPreviousDue);
    if (updateData.showPaymentMethod !== undefined) settings.showPaymentMethod = parseBool(updateData.showPaymentMethod);
    if (updateData.showCollectedBy !== undefined) settings.showCollectedBy = parseBool(updateData.showCollectedBy);
    if (updateData.showQrCode !== undefined) settings.showQrCode = parseBool(updateData.showQrCode);
    if (updateData.enableDualCopy !== undefined) settings.enableDualCopy = parseBool(updateData.enableDualCopy);

    // Custom notes and signatures
    if (updateData.customFooterNote !== undefined) settings.customFooterNote = updateData.customFooterNote;
    if (updateData.customNote !== undefined) settings.customNote = updateData.customNote;
    if (updateData.principalSignatureUrl !== undefined) settings.principalSignatureUrl = updateData.principalSignatureUrl;
    if (updateData.cashierSignatureUrl !== undefined) settings.cashierSignatureUrl = updateData.cashierSignatureUrl;
    if (updateData.instituteSealUrl !== undefined) settings.instituteSealUrl = updateData.instituteSealUrl;
    if (updateData.signatoryTitle) settings.signatoryTitle = updateData.signatoryTitle;
    if (updateData.signatoryTitleBn) settings.signatoryTitleBn = updateData.signatoryTitleBn;

    settings.updatedAt = new Date();
    logger.info(`[Receipt Settings] Updated for tenant ${tenantId} (Paper: ${settings.paperSize})`);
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

export default new ReceiptSettingsRepository();
