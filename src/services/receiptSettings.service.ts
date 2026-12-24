/**
 * Money Receipt Settings & Layout Service
 * Manages receipt paper sizes, field toggles, and live receipt preview.
 */

const _receiptSettingsRepository_mod = require('../repositories/receiptSettings.repository');


const receiptSettingsRepository = _receiptSettingsRepository_mod?.default || _receiptSettingsRepository_mod;
const _feeRepository_mod = require('../repositories/fee.repository');

const feeRepository = _feeRepository_mod?.default || _feeRepository_mod;
const { qrService } = require('./qrService');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const RECEIPT_PAPER_SIZES = [
  {
    id: 'THERMAL_80MM',
    name: 'থার্মাল ৮০মিমি রোল (Thermal 80mm POS)',
    nameEn: 'Thermal 80mm (Standard POS Roll)',
    width: '80mm (~300px)',
    description: 'সর্বাধিক প্রচলিত ৮০মিমি রোল প্রিন্টার। রিটেইল কাউন্টার ও দ্রুত কিস্তি ও মাসিক ফি আদায়ের জন্য সর্বোত্তম।',
    icon: '🧾',
    badge: 'Standard POS',
  },
  {
    id: 'THERMAL_58MM',
    name: 'থার্মাল ৫৮মিমি মিনি রোল (Thermal 58mm Mini)',
    nameEn: 'Thermal 58mm (Compact Mobile POS)',
    width: '58mm (~220px)',
    description: 'পোর্টেবল ব্লুটুথ বা মিনি পিওএস প্রিন্টার। মেস, গেট বা তাৎক্ষণিক কালেকশনের জন্য আল্ট্রা-কম্প্যাক্ট লেআউট।',
    icon: '🖨️',
    badge: 'Mini POS',
  },
  {
    id: 'HALF_A4',
    name: 'হাফ-এ৪ / এ৫ ভাউচার (Half-A4 / A5 Voucher)',
    nameEn: 'Half-A4 / A5 Landscape Voucher',
    width: '210mm × 148mm',
    description: 'প্রাতিষ্ঠানিক পূর্ণাঙ্গ ক্যাশ মেমো। একই শিটে শিক্ষার্থী কপি ও অফিস কপি (ডুয়াল কপি) কাটিং লাইনসহ প্রিন্টযোগ্য।',
    icon: '📄',
    badge: 'Institutional A4/A5',
  },
  {
    id: 'A5_LANDSCAPE',
    name: 'এ৫ ল্যান্ডস্কেপ ডুয়াল কপি (A5 Dual Copy)',
    nameEn: 'A5 Landscape Dual Copy',
    width: '210mm × 148mm',
    description: 'এ৫ আকারের ল্যান্ডস্কেপ লেআউট। পাশাপাশি বা উপর-নিচে শিক্ষার্থী ও অফিস রেকর্ড ডুপ্লিকেট কপি।',
    icon: '📑',
    badge: 'Dual Voucher',
  },
];

class ReceiptSettingsService {
  /**
   * Catalog getter
   */
  get paperSizes() {
    const map = {};
    RECEIPT_PAPER_SIZES.forEach(p => { map[p.id] = p; });
    return map;
  }

  getPaperSizes() {
    return RECEIPT_PAPER_SIZES;
  }

  async getSettings(tenant) {
    return receiptSettingsRepository.getSettings(tenant.id, tenant);
  }

  async saveSettings(tenantId, data) {
    return receiptSettingsRepository.saveSettings(tenantId, data);
  }

  async resetSettings(tenantId, tenant) {
    return receiptSettingsRepository.resetSettings(tenantId, tenant);
  }

  /**
   * Generates sample preview context for Money Receipt Customizer
   */
  async getReceiptPreview(tenant, overrides = {}, req = null) {
    let settings = await this.getSettings(tenant);
    if (overrides && typeof overrides === 'object') {
      settings = { ...settings, ...overrides };
    }

    const sampleInvoice = {
      id: 'inv-preview-001',
      invoiceNumber: `INV-${tenant.code || 'SCH'}-2026-0042`,
      studentIdCode: `${tenant.code || 'SCH'}-2026-0001`,
      studentName: 'তাহমিদুর রহমান (Tahmidur Rahman)',
      studentNameBn: 'তাহমিদুর রহমান',
      className: 'Class 10 (দশম শ্রেণি)',
      rollNumber: 1,
      guardianName: 'মো: মতিউর রহমান (পিতা)',
      guardianPhone: '01819-000001',
      title: 'মার্চ ২০২৬ বেতন ও সেশন চার্জ',
      titleBn: 'মার্চ ২০২৬ বেতন ও সেশন চার্জ',
      month: 3,
      year: 2026,
      subtotal: 3200,
      waiverAmount: 500,
      lateFee: 0,
      totalAmount: 2700,
      paidAmount: 2700,
      dueBalance: 0,
      previousDue: 850,
      status: 'PAID',
      collectedByName: 'হিসাবরক্ষক (Accountant)',
      items: [
        { id: 'it-1', title: 'Monthly Tuition Fee (মাসিক বেতন)', amount: 2000 },
        { id: 'it-2', title: 'ICT & Science Lab Fee (ল্যাব ফি)', amount: 700 },
        { id: 'it-3', title: 'Library & Sports Fee (লাইব্রেরি ও ক্রীড়া)', amount: 500 },
      ],
    };

    const sampleTransaction = {
      receiptNumber: `RCT-${tenant.code || 'SCH'}-2026-0042`,
      amount: 2700,
      method: 'CASH',
      paidAt: new Date(),
      gatewayTrxId: 'CSH-901824',
      collectedBy: 'ক্যাশিয়ার কর্মকর্তা',
    };

    const qrResult = await qrService.generateReceiptQR(sampleTransaction.receiptNumber, sampleInvoice, tenant, req);

    return {
      settings,
      paperSizes: RECEIPT_PAPER_SIZES,
      invoice: sampleInvoice,
      transaction: sampleTransaction,
      qrCodeDataURI: qrResult.qrCodeDataURI,
      verifyUrl: qrResult.verifyUrl,
    };
  }
}

export default new ReceiptSettingsService();
