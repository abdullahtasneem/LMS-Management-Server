/**
 * Digital OTP Gate Pass Service
 * Coordinates student lookup, 4-digit OTP dispatch via SMS/WhatsApp, and exit verification.
 */

const _gatePassRepository_mod = require('../repositories/gatepass.repository');


const gatePassRepository = _gatePassRepository_mod?.default || _gatePassRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _smsService_mod = require('./sms/sms.service');

const smsService = _smsService_mod?.default || _smsService_mod;
const _whatsappService_mod = require('./whatsapp/whatsapp.service');

const whatsappService = _whatsappService_mod?.default || _whatsappService_mod;
const {
  extractRecipientDetails,
  resolveStudentRecipientPhone,
  isValidBdPhoneNumber,
} = require('../utils/phoneFormatter');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class GatePassService {
  /**
   * Generates a 4-digit OTP and dispatches alert to guardian
   */
  async requestGatePass({
    tenantId,
    tenant,
    studentIdCode,
    reason,
    reasonNotes,
    pickupPersonName,
    requestedBy = 'Gate Security',
  }) {
    logger.info(`[Gate Pass] Requesting exit pass for student: ${studentIdCode} [Tenant: ${tenantId}]`);

    // 1. Lookup student and guardian details
    const student = await studentRepository.findByStudentIdCode(tenantId, studentIdCode);
    if (!student) {
      throw new Error(`শিক্ষার্থী আইডি '${studentIdCode}' পাওয়া যায়নি।`);
    }

    if (reason === 'LEAVE' || reason === 'APPROVED_LEAVE') {
      const _studentLeaveService_mod = require('./studentLeave.service');

      const studentLeaveService = _studentLeaveService_mod?.default || _studentLeaveService_mod;
      const hasApproved = await studentLeaveService.hasApprovedLeaveForStudent(tenantId, student.id, new Date());
      if (!hasApproved) {
        throw new Error('অনুমোদিত ছুটির আবেদন (APPROVED) ছাড়া ছুটি-ভিত্তিক গেট পাস ইস্যু করা যাবে না।');
      }
    }

    const recipientDetails = extractRecipientDetails(student);
    const guardianName = recipientDetails.guardianName;
    const guardianPhone = recipientDetails.guardianPhoneE164 || recipientDetails.primaryPhoneE164;

    if (!guardianPhone || !isValidBdPhoneNumber(guardianPhone)) {
      throw new Error(`শিক্ষার্থী '${student.user?.fullName || studentIdCode}'-এর প্রোফাইলে কোনো বৈধ অভিভাবক মোবাইল নম্বর পাওয়া যায়নি। অনুগ্রহ করে প্রোফাইল আপডেট করুন।`);
    }

    // 2. Generate 4-digit numeric OTP
    const otpCode = String(Math.floor(1000 + Math.random() * 9000));

    // 3. Store pending gate pass
    const pass = await gatePassRepository.create(tenantId, {
      tenantCode: tenant?.code || 'EMS',
      studentIdCode: student.studentIdCode,
      studentName: recipientDetails.studentName,
      className: recipientDetails.className,
      rollNumber: recipientDetails.rollNumber,
      guardianName,
      guardianPhone,
      reason,
      reasonNotes,
      pickupPersonName: pickupPersonName || guardianName,
      otpCode,
    });

    // 4. Dispatch OTP via SMS and WhatsApp to Guardian
    const message = `নিরাপত্তা সতর্কতা: ${tenant?.name || 'স্কুল'}-এ আপনার সন্তান ${pass.studentName}-এর জন্য গেট পাস (কারণ: ${reason}) অনুরোধ করা হয়েছে। অনুমোদনের ওটিপি (OTP): ${otpCode} (মেয়াদ ১৫ মিনিট)।`;

    try {
      await smsService.sendCustomSms(tenantId, guardianPhone, message, tenant?.name || 'EMS_GATE');
    } catch (err) {
      logger.warn(`[Gate Pass] SMS dispatch failed: ${err.message}`);
    }

    try {
      await whatsappService.sendMessage(tenantId, {
        recipient: guardianPhone,
        text: message,
        studentName: pass.studentName,
        eventType: 'GATE_PASS_OTP',
      });
    } catch (err) {
      logger.warn(`[Gate Pass] WhatsApp dispatch failed: ${err.message}`);
    }

    const digits = guardianPhone.replace(/\D/g, '');
    const guardianPhoneMasked = digits.length >= 6
      ? digits.slice(0, 3) + '*****' + digits.slice(-3)
      : guardianPhone;

    return {
      pass,
      otpCode, // For testing/sandbox display
      guardianPhoneMasked,
    };
  }

  /**
   * Verifies OTP and authorizes exit
   */
  async verifyAndAuthorize(tenantId, passId, enteredOtp, verifiedBy) {
    logger.info(`[Gate Pass] Verifying OTP for pass ${passId}`);
    return await gatePassRepository.verifyOtp(tenantId, passId, enteredOtp, verifiedBy);
  }
}

export default new GatePassService();
