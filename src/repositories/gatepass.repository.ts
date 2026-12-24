/**
 * Digital OTP Gate Pass Repository
 * Manages smart campus security exit authorization with 4-digit OTP verification.
 * Supports zero-dependency offline fallback.
 */

const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const SEED_PASSES = [
  {
    id: 'gp-001',
    tenantId: 'ten-school-001',
    passNumber: 'GP-RMSC-2026-0001',
    studentIdCode: 'RMSC-2026-0001',
    studentName: 'তাহমিদুর রহমান',
    className: 'Class 9',
    rollNumber: '01',
    guardianName: 'মোঃ মাহবুবুর রহমান (পিতা)',
    guardianPhone: '01819000001',
    reason: 'হঠাৎ অসুস্থতা (মাথাব্যথা ও জ্বর)',
    reasonNotes: 'স্কুল হেলথ সেন্টারের পরামর্শ অনুযায়ী জরুরি ভিত্তিতে বাসায় প্রেরণ।',
    pickupPersonName: 'মোঃ রফিকুল ইসলাম (অভিভাবক নিজে)',
    otpCode: '4829',
    otpExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
    isVerified: true,
    status: 'APPROVED',
    exitTimestamp: new Date('2026-11-24T12:45:00Z'),
    verifiedBy: 'প্রধান নিরাপত্তা কর্মকর্তা (গেট ১)',
    qrCodeUrl: '/verify/gatepass/gp-001',
    createdAt: new Date('2026-11-24T12:30:00Z'),
  },
  {
    id: 'gp-002',
    tenantId: 'ten-school-001',
    passNumber: 'GP-RMSC-2026-0002',
    studentIdCode: 'RMSC-2026-0002',
    studentName: 'মাহিয়া তাসনিম',
    className: 'Class 9',
    rollNumber: '02',
    guardianName: 'তানজিলা হক (মাতা)',
    guardianPhone: '01819000002',
    reason: 'পারিবারিক জরুরি কাজ ও চিকিৎসকের সিরিয়াল',
    reasonNotes: 'দুপুর ২টায় স্পেশালিস্ট ডাক্তারের পূর্বনির্ধারিত অ্যাপয়েন্টমেন্ট রয়েছে।',
    pickupPersonName: 'তানজিলা হক',
    otpCode: '7193',
    otpExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
    isVerified: false,
    status: 'PENDING_OTP',
    exitTimestamp: null,
    verifiedBy: null,
    qrCodeUrl: '/verify/gatepass/gp-002',
    createdAt: new Date('2026-11-25T08:15:00Z'),
  },
];

class GatePassRepository {
  async listPasses(tenantId, filters = {}) {
    if (process.env.DB_DISABLED === 'true') {
      let list = SEED_PASSES.filter((p) => p.tenantId === tenantId);
      if (filters.status) list = list.filter((p) => p.status === filters.status);
      if (filters.studentIdCode) list = list.filter((p) => p.studentIdCode === filters.studentIdCode);
      return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    try {
      const where = { tenantId };
      if (filters.status) where.status = filters.status;
      if (filters.studentIdCode) where.studentIdCode = filters.studentIdCode;
      return await prisma.gatePass.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      logger.warn(`Prisma listPasses fallback: ${err.message}`);
      return SEED_PASSES.filter((p) => p.tenantId === tenantId);
    }
  }

  async findById(tenantId, id) {
    if (process.env.DB_DISABLED === 'true') {
      return SEED_PASSES.find((p) => (p.tenantId === tenantId || !tenantId) && (p.id === id || p.passNumber === id)) || null;
    }

    try {
      const where = tenantId ? { tenantId, id } : { id };
      let pass = await prisma.gatePass.findFirst({ where });
      if (!pass) {
        pass = await prisma.gatePass.findFirst({
          where: tenantId ? { tenantId, passNumber: id } : { passNumber: id },
        });
      }
      return pass || SEED_PASSES.find((p) => p.id === id || p.passNumber === id) || null;
    } catch (err) {
      return SEED_PASSES.find((p) => (p.tenantId === tenantId || !tenantId) && (p.id === id || p.passNumber === id)) || null;
    }
  }

  async create(tenantId, data) {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const passNumber = data.passNumber || `GP-${data.tenantCode || 'EMS'}-${new Date().getFullYear()}-${randomSuffix}`;
    const otpCode = data.otpCode || String(Math.floor(1000 + Math.random() * 9000));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins expiry

    const item = {
      id: data.id || `gp-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      tenantId,
      passNumber,
      studentIdCode: data.studentIdCode,
      studentName: data.studentName,
      className: data.className || 'General',
      rollNumber: data.rollNumber || '01',
      guardianName: data.guardianName,
      guardianPhone: data.guardianPhone,
      reason: data.reason || 'General Leave',
      reasonNotes: data.reasonNotes || null,
      pickupPersonName: data.pickupPersonName || data.guardianName,
      otpCode,
      otpExpiresAt: expiresAt,
      isVerified: false,
      status: 'PENDING_OTP',
      exitTimestamp: null,
      verifiedBy: null,
      qrCodeUrl: `/verify/gatepass/${data.id || passNumber}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (process.env.DB_DISABLED === 'true') {
      SEED_PASSES.unshift(item);
      return item;
    }

    try {
      return await prisma.gatePass.create({ data: item });
    } catch (err) {
      logger.warn(`Prisma create gatePass fallback: ${err.message}`);
      SEED_PASSES.unshift(item);
      return item;
    }
  }

  async verifyOtp(tenantId, passId, enteredOtp, verifiedBy = 'Gate Security Officer') {
    const pass = await this.findById(tenantId, passId);
    if (!pass) {
      return { success: false, message: 'গেট পাস খুঁজে পাওয়া যায়নি।' };
    }

    if (pass.status === 'APPROVED') {
      return { success: false, message: 'এই গেট পাসটি ইতিপূর্বেই অনুমোদিত হয়েছে।' };
    }

    if (new Date() > new Date(pass.otpExpiresAt)) {
      return { success: false, message: 'ওটিপির মেয়াদ শেষ হয়ে গেছে। নতুন ওটিপি অনুরোধ করুন।' };
    }

    if (String(pass.otpCode).trim() !== String(enteredOtp).trim()) {
      return { success: false, message: 'প্রদত্ত ওটিপিটি সঠিক নয়। পুনরায় চেষ্টা করুন।' };
    }

    // Success: mark approved
    pass.isVerified = true;
    pass.status = 'APPROVED';
    pass.exitTimestamp = new Date();
    pass.verifiedBy = verifiedBy;
    pass.updatedAt = new Date();

    if (process.env.DB_DISABLED !== 'true') {
      try {
        await prisma.gatePass.update({
          where: { id: pass.id },
          data: {
            isVerified: true,
            status: 'APPROVED',
            exitTimestamp: pass.exitTimestamp,
            verifiedBy,
          },
        });
      } catch (err) {
        logger.warn(`Prisma update gatePass fallback: ${err.message}`);
      }
    }

    return { success: true, pass, message: 'ওটিপি সফলভাবে যাচাই হয়েছে। শিক্ষার্থী প্রস্থান অনুমোদিত।' };
  }

  async cancelPass(tenantId, passId, reason) {
    const pass = await this.findById(tenantId, passId);
    if (!pass) return false;
    pass.status = 'CANCELLED';
    pass.reasonNotes = (pass.reasonNotes ? pass.reasonNotes + ' | ' : '') + `বাতিলের কারণ: ${reason}`;
    return true;
  }
}

export default new GatePassRepository();
