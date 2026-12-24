/**
 * Document Customization & ID Card Template Designer Service
 * Orchestrates template selection, photo visibility guards,
 * document language resolution, and signature/seal embedding.
 */

const _documentSettingsRepository_mod = require('../repositories/documentSettings.repository');


const documentSettingsRepository = _documentSettingsRepository_mod?.default || _documentSettingsRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const { qrService } = require('./qrService');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Available ID Card Templates Catalog
const ID_CARD_TEMPLATES = [
  {
    id: 'TEMPLATE_1',
    name: 'ক্লাসিক ভার্টিক্যাল পোর্ট্রেট (Classic Wave)',
    nameEn: 'Classic Vertical Portrait (Modern Wave)',
    orientation: 'PORTRAIT',
    dimensions: '340px × 520px',
    description: 'আধুনিক গ্রেডিয়েন্ট হেডার কার্ভ, সেন্টার্ড স্টুডেন্ট ফটো ও ডিটেইলস গ্রিড। স্কুল ও সাধারণ প্রতিষ্ঠানের জন্য আদর্শ।',
    previewBadge: 'Standard School',
    icon: '📇',
  },
  {
    id: 'TEMPLATE_2',
    name: 'কর্পোরেট মিনিমালিস্ট ভার্টিক্যাল (Clean Border)',
    nameEn: 'Corporate Minimalist Vertical (Front QR)',
    orientation: 'PORTRAIT',
    dimensions: '340px × 520px',
    description: 'স্লিম বর্ডার অ্যাকসেন্ট, ফটো উইথ অ্যাক্টিভ ব্যাজ এবং দ্রুত গেট স্ক্যানিংয়ের জন্য সামনের অংশে কিউআর কোড। কলেজ ও পলিটেকনিকের জন্য আদর্শ।',
    previewBadge: 'Modern College',
    icon: '🏢',
  },
  {
    id: 'TEMPLATE_3',
    name: 'হরাইজন্টাল ল্যান্ডস্কেপ ব্যাজ (Horizontal Badge)',
    nameEn: 'Horizontal Landscape Badge',
    orientation: 'LANDSCAPE',
    dimensions: '520px × 340px',
    description: 'ওয়াইড ল্যান্ডস্কেপ ফরম্যাট, পাশাপাশি বড় ফটো, কিউআর কোড ও পূর্ণাঙ্গ বিবরণ। লিনিয়ার লে-আউট ও ফিতা ব্যাজের উপযোগী।',
    previewBadge: 'Landscape Badge',
    icon: '🏷️',
  },
  {
    id: 'TEMPLATE_4',
    name: 'ঐতিহ্যবাহী ইসলামিক জ্যামিতিক ডিজাইন (Islamic Geometric)',
    nameEn: 'Madrasa / Traditional Islamic Geometric Style',
    orientation: 'PORTRAIT',
    dimensions: '340px × 520px',
    description: 'মিহরাব ও ঐতিহ্যবাহী ইসলামিক জ্যামিতিক ফ্রেম, আরবি ক্যালিগ্রাফি বিসমিল্লাহ, হিজরি শিক্ষাবর্ষ ও সবুজ-সোনালি আভিজাত্য। কওমি ও আলিয়া মাদরাসার জন্য উপযুক্ত।',
    previewBadge: 'Madrasa Specialized',
    icon: '🕌',
  },
];

class DocumentSettingsService {
  /**
   * Templates catalog dictionary
   */
  get templates() {
    const map = {};
    ID_CARD_TEMPLATES.forEach(t => { map[t.id] = t; });
    return map;
  }

  /**
   * Returns list of available ID card designer templates
   */
  getTemplates() {
    return ID_CARD_TEMPLATES;
  }

  /**
   * Retrieves document settings for active tenant
   */
  async getSettings(tenant) {
    return documentSettingsRepository.getSettings(tenant.id, tenant);
  }

  /**
   * Updates document settings
   */
  async saveSettings(tenantId, updateData) {
    return documentSettingsRepository.saveSettings(tenantId, updateData);
  }

  /**
   * Resets document settings to factory defaults
   */
  async resetSettings(tenantId, tenant) {
    return documentSettingsRepository.resetSettings(tenantId, tenant);
  }

  /**
   * Generates live preview context for ID Card Designer
   */
  async getPreviewData(tenant, overrides = {}, req = null) {
    let settings = await this.getSettings(tenant);
    if (overrides && typeof overrides === 'object') {
      settings = { ...settings, ...overrides };
    }
    const { students } = await studentRepository.findStudents(tenant.id, { limit: 1 });
    const student = students && students[0]
      ? await studentRepository.findByIdWithDetails(tenant.id, students[0].id)
      : null;

    let sampleStudent = {
      id: 'preview-stu-01',
      studentIdCode: `${tenant.code}-2026-0001`,
      fullName: 'তাহমিদুর রহমান',
      fullNameBn: 'তাহমিদুর রহমান',
      avatarUrl: null,
      gender: 'MALE',
      className: 'Class 10',
      classNameBn: 'দশম শ্রেণি (SSC)',
      sectionName: 'Padma (A)',
      rollNumber: 1,
      rollNumberBn: '১',
      bloodGroup: 'B+',
      emergencyPhone: '01819-000001',
      fatherName: 'মাহবুবুর রহমান',
      presentAddress: 'বাড়ি #১২, ধানমন্ডি, ঢাকা',
      validUntil: 'December 2026',
      rfidCardNumber: 'RFID-904812',
    };

    if (student) {
      const activeEnrollment = student.enrollments && student.enrollments[0];
      const guardian = student.guardians && student.guardians[0];
      sampleStudent = {
        id: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user?.fullName || sampleStudent.fullName,
        fullNameBn: student.user?.fullNameBn || student.user?.fullName || sampleStudent.fullNameBn,
        avatarUrl: student.user?.avatarUrl || student.avatarUrl || null,
        gender: student.gender || student.user?.gender || 'MALE',
        className: activeEnrollment?.academicClass?.name || activeEnrollment?.className || sampleStudent.className,
        classNameBn: activeEnrollment?.academicClass?.nameBn || activeEnrollment?.classNameBn || sampleStudent.classNameBn,
        sectionName: activeEnrollment?.section?.name || activeEnrollment?.sectionName || sampleStudent.sectionName,
        rollNumber: activeEnrollment?.rollNumber || 1,
        rollNumberBn: activeEnrollment?.rollNumber ? String(activeEnrollment.rollNumber) : '১',
        bloodGroup: student.bloodGroup || sampleStudent.bloodGroup,
        emergencyPhone: student.emergencyPhone || guardian?.fatherPhone || sampleStudent.emergencyPhone,
        fatherName: guardian?.fatherName || sampleStudent.fatherName,
        presentAddress: student.presentAddress || sampleStudent.presentAddress,
        validUntil: `December ${new Date().getFullYear()}`,
        rfidCardNumber: student.rfidCardNumber || sampleStudent.rfidCardNumber,
      };
    }

    const qrResult = await qrService.generateStudentIdCardQR(sampleStudent, tenant, req);

    return {
      settings,
      templates: ID_CARD_TEMPLATES,
      sampleStudent,
      student: sampleStudent,
      qrCodeDataURI: qrResult.qrCodeDataURI,
      verifyUrl: qrResult.verifyUrl,
    };
  }

  /**
   * Helper to resolve bilingual/multilingual strings based on document language
   * @param {string} mode 'BANGLA' | 'ENGLISH' | 'BILINGUAL'
   * @param {Object} options { bn: string, en: string }
   */
  resolveLanguageText(mode, { bn = '', en = '' }) {
    if (mode === 'BANGLA') return bn || en;
    if (mode === 'ENGLISH') return en || bn;
    // BILINGUAL
    if (bn && en && bn !== en) {
      return `${bn} / ${en}`;
    }
    return bn || en;
  }
}

export default new DocumentSettingsService();
