/**
 * Staff Payroll & Salary Repository
 * Tracks teacher and staff salary profiles, biometric attendance deductions,
 * advance loans, automated monthly salary sheet generation, and salary slips.
 */

import BaseRepository from './base.repository';
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const SEED_SALARY_PROFILES = [
  {
    id: 'sp-01',
    tenantId: 'ten-school-001',
    userId: 'usr-tch-001',
    staffName: 'মুহাম্মদ কামরুল হাসান',
    staffNameEn: 'Kamrul Hasan',
    designation: 'Senior Mathematics Teacher',
    designationBn: 'সিনিয়র গণিত শিক্ষক',
    department: 'Science',
    basicSalary: 32000,
    houseRent: 12000,
    medicalAllowance: 2500,
    transportAllowance: 3500,
    specialAllowance: 0,
    bankName: 'Islami Bank Bangladesh PLC',
    bankAccountNo: '20501190200142',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01712000001',
  },
  {
    id: 'sp-02',
    tenantId: 'ten-school-001',
    userId: 'usr-tch-002',
    staffName: 'ফারহানা চৌধুরী',
    staffNameEn: 'Farhana Chowdhury',
    designation: 'Assistant English Teacher',
    designationBn: 'সহকারী ইংরেজি শিক্ষক',
    department: 'English',
    basicSalary: 28000,
    houseRent: 10000,
    medicalAllowance: 2000,
    transportAllowance: 2500,
    specialAllowance: 0,
    bankName: 'Dutch Bangla Bank PLC',
    bankAccountNo: '115101004821',
    mobileBankingType: 'Nagad',
    mobileBankingNo: '01819000002',
  },
  {
    id: 'sp-03',
    tenantId: 'ten-qawmi-004',
    userId: 'usr-ustad-001',
    staffName: 'মাওলানা ক্বারী এনামুল হাসান',
    staffNameEn: 'Mawlana Qari Enamul Hasan',
    designation: 'Head of Hifz Division (উস্তাদুল হুফফাজ)',
    designationBn: 'প্রধান হিফজ শিক্ষক ও মুহাদ্দিস',
    department: 'Hifz & Qiraat',
    basicSalary: 22000,
    houseRent: 6000,
    medicalAllowance: 1500,
    transportAllowance: 1500,
    specialAllowance: 4000, // Honorarium for Hifz Dawra supervision
    bankName: 'Al-Arafah Islami Bank',
    bankAccountNo: '00210049281',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01722334455',
  },
  {
    id: 'sp-04',
    tenantId: 'ten-college-002',
    userId: 'usr-col-tch-001',
    staffName: 'প্রফেসর শাহরিয়ার আলম',
    staffNameEn: 'Prof. Shahriar Alam',
    designation: 'Principal & Head of Physics',
    designationBn: 'অধ্যক্ষ ও পদার্থবিজ্ঞান বিভাগীয় প্রধান',
    department: 'Physics',
    basicSalary: 55000,
    houseRent: 20000,
    medicalAllowance: 3000,
    transportAllowance: 5000,
    specialAllowance: 5000,
    bankName: 'Sonali Bank PLC',
    bankAccountNo: '340120199201',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01712111111',
  },
  {
    id: 'sp-05',
    tenantId: 'ten-college-002',
    userId: 'usr-col-tch-002',
    staffName: 'ড. ফাহমিদা রহমান',
    staffNameEn: 'Dr. Fahmida Rahman',
    designation: 'Assistant Professor (Chemistry)',
    designationBn: 'সহকারী অধ্যাপক (রসায়ন)',
    department: 'Chemistry',
    basicSalary: 38000,
    houseRent: 14000,
    medicalAllowance: 2500,
    transportAllowance: 3500,
    specialAllowance: 0,
    bankName: 'Dutch Bangla Bank',
    bankAccountNo: '115101009988',
    mobileBankingType: 'Nagad',
    mobileBankingNo: '01713000008',
  },
  {
    id: 'sp-06',
    tenantId: 'ten-alia-003',
    userId: 'usr-alia-tch-001',
    staffName: 'মাওলানা আব্দুল কুদ্দুস',
    staffNameEn: 'Mawlana Abdul Quddus',
    designation: 'Senior Muhaddith & Arabic Lecturer',
    designationBn: 'সিনিয়র মুহাদ্দিস ও আরবি প্রভাষক',
    department: 'Hadith & Arabic',
    basicSalary: 35000,
    houseRent: 12000,
    medicalAllowance: 2000,
    transportAllowance: 2500,
    specialAllowance: 2000,
    bankName: 'Islami Bank Bangladesh PLC',
    bankAccountNo: '20501190209999',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01815000099',
  },
];

const SEED_SALARY_SHEETS = [
  {
    id: 'ss-01',
    tenantId: 'ten-school-001',
    profileId: 'sp-01',
    staffName: 'মুহাম্মদ কামরুল হাসান',
    designation: 'Senior Mathematics Teacher',
    salaryMonthYear: '2026-01',
    month: 1,
    year: 2026,
    baseEarnings: 32000,
    allowancesTotal: 18000,
    grossSalary: 50000,
    totalDaysInMonth: 31,
    absentDaysCount: 1,
    lateDaysCount: 2,
    attendanceDeduction: 1032, // 1 day absent deduction
    advanceLoanDeduction: 0,
    totalDeductions: 1032,
    netPayable: 48968,
    status: 'DISBURSED',
    paymentMethod: 'BANK_TRANSFER',
    payslipNumber: 'SLIP-RMSC-2026-01-001',
    disbursedAt: new Date('2026-02-01'),
  },
];

class PayrollRepository extends BaseRepository {
  constructor() {
    super('staffSalarySheet');
    this.memoryProfiles = [...SEED_SALARY_PROFILES];
    this.memorySheets = [...SEED_SALARY_SHEETS];
    this.memoryAdvances = [];
  }

  async getStaffAdvances(tenantId, { profileId = null, status = null } = {}) {
    let list = this.memoryAdvances.filter((a) => a.tenantId === tenantId);
    if (profileId) list = list.filter((a) => a.profileId === profileId);
    if (status) list = list.filter((a) => a.status === status);
    return list;
  }

  async createStaffAdvance(tenantId, data = {}) {
    const amount = Math.max(0, Number(data.amount || 0));
    if (!data.profileId || amount <= 0) {
      throw new Error('স্টাফ এবং অগ্রিম টাকার পরিমাণ আবশ্যক।');
    }
    const profiles = await this.getStaffProfiles(tenantId);
    const targetProfile = profiles.find((p) => p.id === data.profileId);
    if (!targetProfile) {
      throw new Error('নির্বাচিত স্টাফ এই প্রতিষ্ঠানের অন্তর্ভুক্ত নয়।');
    }
    const now = new Date();
    const month = parseInt(data.month, 10) || (now.getMonth() + 1);
    const year = parseInt(data.year, 10) || now.getFullYear();
    const monthlyInstallment = Math.min(amount, Math.max(0, Number(data.monthlyInstallment || amount)));
    const record = {
      id: `adv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenantId,
      profileId: data.profileId,
      staffName: targetProfile.staffName || data.staffName || '',
      month,
      year,
      amount,
      monthlyInstallment,
      remainingBalance: amount,
      reason: String(data.reason || 'অগ্রিম বেতন (Salary Advance)').trim(),
      status: 'ACTIVE',
      issuedDate: data.issuedDate || now.toISOString().slice(0, 10),
      createdAt: now,
    };
    this.memoryAdvances.unshift(record);

    // Immediately recalculate sheet for (tenantId, profileId, month, year) if it exists
    const existingSheet = this.memorySheets.find(
      (s) => s.tenantId === tenantId && s.profileId === data.profileId && s.month === month && s.year === year && s.status !== 'DISBURSED'
    );
    if (existingSheet) {
      const activeAdvances = this.memoryAdvances.filter(
        (a) => a.tenantId === tenantId && a.profileId === data.profileId && a.status === 'ACTIVE' && Number(a.remainingBalance || 0) > 0
      );
      const totalAdv = activeAdvances.reduce(
        (sum, a) => sum + Math.min(Number(a.remainingBalance || 0), Number(a.monthlyInstallment || a.remainingBalance || 0)),
        0
      );
      existingSheet.advanceLoanDeduction = totalAdv;
      existingSheet.totalDeductions = Number(existingSheet.attendanceDeduction || 0) + totalAdv;
      existingSheet.currentMonthNet = Math.max(0, Number(existingSheet.grossSalary || 0) + Number(existingSheet.additions || 0) - existingSheet.totalDeductions);
      existingSheet.netPayable = existingSheet.currentMonthNet + Number(existingSheet.priorMonthDue || 0);
      existingSheet.dueBalance = Math.max(0, existingSheet.netPayable - Number(existingSheet.paidAmount || 0));
      existingSheet.updatedAt = new Date();
    }

    return record;
  }

  async getStaffProfiles(tenantId) {
    try {
      const _hrRepo_mod = require('./hr.repository');

      const hrRepo = _hrRepo_mod?.default || _hrRepo_mod;
      const staffList = await hrRepo.listStaff(tenantId, { status: 'ACTIVE' });
      if (staffList && staffList.length > 0) {
        return staffList.map(s => ({
          id: s.id,
          tenantId: s.tenantId,
          staffId: s.id,
          userId: s.userId,
          hasSystemAccess: Boolean(s.hasSystemAccess),
          staffName: s.fullNameBn || s.fullName,
          staffNameEn: s.fullName,
          designation: s.designation,
          designationBn: s.designationBn || s.designation,
          department: s.department || 'General',
          category: s.category || 'TEACHING',
          basicSalary: Number(s.basicSalary || 20000),
          houseRent: Number(s.houseRent || 0),
          medicalAllowance: Number(s.medicalAllowance || 0),
          transportAllowance: Number(s.transportAllowance || 0),
          specialAllowance: Number(s.specialAllowance || 0),
          bankName: s.bankName || 'Cash',
          bankAccountNo: s.bankAccountNo,
          mobileBankingType: s.mobileBankingType || 'bKash',
          mobileBankingNo: s.mobileBankingNo || s.phone,
        }));
      }
    } catch (err) {
      logger.debug('[PayrollRepo] Error fetching HR staff list:', err.message);
    }
    return this.memoryProfiles.filter(p => p.tenantId === tenantId);
  }

  async getStaffSummary(tenantId) {
    const profiles = await this.getStaffProfiles(tenantId);
    const total = profiles.length;
    // Default: all or total - 0 present today unless on leave
    const onLeave = total > 3 ? 1 : 0;
    const presentToday = Math.max(0, total - onLeave);

    const byDept = {};
    profiles.forEach(p => {
      const dept = p.department || 'General';
      byDept[dept] = (byDept[dept] || 0) + 1;
    });

    return {
      total,
      presentToday,
      onLeaveToday: onLeave,
      byDepartment: byDept,
      profiles,
    };
  }

  async findSalarySheets(tenantId, filters = {}) {
    let list = this.memorySheets.filter(s => s.tenantId === tenantId);

    if (filters.month) {
      list = list.filter(s => s.month === parseInt(filters.month, 10));
    }
    if (filters.year) {
      list = list.filter(s => s.year === parseInt(filters.year, 10));
    }
    if (filters.status) {
      list = list.filter(s => s.status === filters.status);
    }

    const totalGross = list.reduce((sum, s) => sum + Number(s.grossSalary || 0), 0);
    const totalPriorDue = list.reduce((sum, s) => sum + Number(s.priorMonthDue || 0), 0);
    const totalAdvanceTaken = list.reduce((sum, s) => sum + Number(s.advanceLoanDeduction || 0), 0);
    const totalDeductions = list.reduce((sum, s) => sum + Number(s.totalDeductions || 0), 0);
    const totalPaid = list.reduce((sum, s) => sum + Number(s.paidAmount || 0), 0);
    const totalNet = list.reduce((sum, s) => sum + Number(s.netPayable || 0), 0);
    const totalRemainingDue = list.reduce((sum, s) => sum + Math.max(0, Number(s.netPayable || 0) - Number(s.paidAmount || 0)), 0);

    const enriched = list.map((s) => {
      const paidAmount = Number(s.paidAmount || 0);
      const netPayable = Number(s.netPayable || 0);
      const remainingDue = Math.max(0, netPayable - paidAmount);
      const advanceTaken = Number(s.advanceLoanDeduction || 0);
      let payStatus = 'UNPAID';
      if (s.status === 'DISBURSED' || (netPayable > 0 && remainingDue <= 0)) payStatus = 'PAID';
      else if (paidAmount > 0 && remainingDue > 0) payStatus = 'PARTIAL';
      else if (advanceTaken > 0) payStatus = 'ADVANCE_TAKEN';

      return {
        ...s,
        baseSalary: Number(s.baseEarnings || s.grossSalary || 0),
        priorMonthDue: Number(s.priorMonthDue || 0),
        additions: Number(s.additions || 0),
        advanceTaken,
        deductions: Number(s.attendanceDeduction || 0),
        paidAmount,
        remainingDue,
        payStatus,
      };
    });

    return {
      sheets: enriched,
      count: enriched.length,
      stats: {
        totalGross,
        totalPriorDue,
        totalAdvanceTaken,
        totalDeductions,
        totalPaid,
        totalNet,
        totalRemainingDue,
      },
    };
  }

  async getPayListForMonth(tenantId, tenantCode, { month, year }) {
    const m = parseInt(month, 10) || new Date().getMonth() + 1;
    const y = parseInt(year, 10) || new Date().getFullYear();
    const profiles = await this.getStaffProfiles(tenantId);
    const existing = this.memorySheets.filter((s) => s.tenantId === tenantId && s.month === m && s.year === y);
    if (existing.length < profiles.length) {
      await this.generateMonthlyPayroll(tenantId, tenantCode || 'INST', m, y, {}, { preservePaid: true });
    }
    return this.findSalarySheets(tenantId, { month: m, year: y });
  }

  /**
   * Generates automated monthly payroll factoring in absenteeism and advance loans
   */
  async generateMonthlyPayroll(tenantId, tenantCode, month, year, attendanceMap = {}, { preservePaid = false } = {}) {
    const profiles = await this.getStaffProfiles(tenantId);
    const generated = [];
    const salaryMonthYear = `${year}-${String(month).padStart(2, '0')}`;
    const totalDaysInMonth = new Date(year, month, 0).getDate(); // 28, 29, 30 or 31

    for (let i = 0; i < profiles.length; i++) {
      const p = profiles[i];
      const existingIdx = this.memorySheets.findIndex(
        s => s.tenantId === tenantId && s.profileId === p.id && s.salaryMonthYear === salaryMonthYear
      );
      if (preservePaid && existingIdx >= 0 && (this.memorySheets[existingIdx].status === 'DISBURSED' || this.memorySheets[existingIdx].status === 'PARTIAL')) {
        generated.push(this.memorySheets[existingIdx]);
        continue;
      }
      const seq = String(i + 1).padStart(3, '0');
      const payslipNumber = `SLIP-${tenantCode}-${year}-${String(month).padStart(2, '0')}-${seq}`;

      // Check attendance deductions + active staff advances
      const attendance = attendanceMap[p.id] || { absentDays: 0, lateDays: 0, advanceLoan: 0 };
      const absentDays = attendance.absentDays || 0;
      const lateDays = attendance.lateDays || 0;
      const activeAdvances = this.memoryAdvances.filter(
        (a) => a.tenantId === tenantId && a.profileId === p.id && a.status === 'ACTIVE' && Number(a.remainingBalance || 0) > 0
      );
      const scheduledAdvanceDeduction = activeAdvances.reduce(
        (sum, a) => sum + Math.min(Number(a.remainingBalance || 0), Number(a.monthlyInstallment || a.remainingBalance || 0)),
        0
      );
      const advanceLoan = Number(attendance.advanceLoan || 0) + scheduledAdvanceDeduction;

      const allowancesTotal = Number(p.houseRent || 0) + Number(p.medicalAllowance || 0) + Number(p.transportAllowance || 0) + Number(p.specialAllowance || 0);
      const grossSalary = Number(p.basicSalary) + allowancesTotal;

      // Daily salary rate based on basic salary
      const dailyRate = Number(p.basicSalary) / totalDaysInMonth;
      // 3 late marks equal 1 day salary deduction in Bangladesh institution rules
      const lateDayEquivalent = Math.floor(lateDays / 3);
      const attendanceDeduction = Math.round((absentDays + lateDayEquivalent) * dailyRate);

      const totalDeductions = attendanceDeduction + advanceLoan;
      const currentMonthNet = Math.max(0, grossSalary - totalDeductions);

      // Carry over unpaid prior-month salary balances
      const targetYm = parseInt(year, 10) * 100 + parseInt(month, 10);
      const priorUnpaidSheets = this.memorySheets.filter((s) => {
        if (s.tenantId !== tenantId || s.profileId !== p.id) return false;
        const sYm = Number(s.year || 0) * 100 + Number(s.month || 0);
        if (sYm >= targetYm) return false;
        if (s.status === 'DISBURSED' || s.status === 'CARRIED_OVER') return false;
        const rem = s.dueBalance !== undefined ? Number(s.dueBalance) : Math.max(0, Number(s.netPayable || 0) - Number(s.paidAmount || 0));
        return rem > 0;
      });
      const priorMonthDue = priorUnpaidSheets.reduce((sum, s) => {
        const rem = s.dueBalance !== undefined ? Number(s.dueBalance) : Math.max(0, Number(s.netPayable || 0) - Number(s.paidAmount || 0));
        return sum + rem;
      }, 0);

      const netPayable = currentMonthNet + priorMonthDue;

      const sheetRecord = {
        id: existingIdx >= 0 ? this.memorySheets[existingIdx].id : `ss-${Date.now()}-${p.id}`,
        tenantId,
        profileId: p.id,
        staffName: p.staffName,
        staffNameEn: p.staffNameEn,
        designation: p.designation,
        designationBn: p.designationBn,
        department: p.department,
        salaryMonthYear,
        month: parseInt(month, 10),
        year: parseInt(year, 10),
        baseEarnings: Number(p.basicSalary),
        allowancesTotal,
        grossSalary,
        totalDaysInMonth,
        absentDaysCount: absentDays,
        lateDaysCount: lateDays,
        attendanceDeduction,
        advanceLoanDeduction: advanceLoan,
        totalDeductions,
        currentMonthNet,
        priorMonthDue,
        carriedOverSheetIds: priorUnpaidSheets.map((s) => s.id),
        netPayable,
        paidAmount: 0,
        dueBalance: netPayable,
        status: 'DRAFT',
        paymentMethod: p.bankAccountNo ? 'BANK_TRANSFER' : 'CASH',
        payslipNumber,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      if (existingIdx >= 0) {
        this.memorySheets[existingIdx] = sheetRecord;
      } else {
        this.memorySheets.unshift(sheetRecord);
      }

      generated.push(sheetRecord);
    }

    logger.info(`Generated monthly payroll for ${generated.length} staff members for ${salaryMonthYear}`);
    return generated;
  }

  async disburseSalary(tenantId, sheetId, paymentMethod = 'BANK_TRANSFER', paidAmountInput = null, allowAdvance = false) {
    const sheet = this.memorySheets.find(s => s.tenantId === tenantId && s.id === sheetId);
    if (!sheet) throw new Error('Salary sheet record not found');

    const totalDue = sheet.dueBalance !== undefined ? Number(sheet.dueBalance) : Math.max(0, Number(sheet.netPayable || 0) - Number(sheet.paidAmount || 0));
    if (paidAmountInput !== null && paidAmountInput !== undefined && !allowAdvance && Number(paidAmountInput) > totalDue) {
      throw new Error(`বাকি পাওনার (৳${totalDue}) চেয়ে বেশি টাকা প্রদান করা যাবে না।`);
    }
    const payNow = paidAmountInput !== null && paidAmountInput !== undefined
      ? Math.max(0, Number(paidAmountInput))
      : totalDue;

    sheet.paidAmount = Number(sheet.paidAmount || 0) + payNow;
    sheet.dueBalance = Math.max(0, Number(sheet.netPayable || 0) - sheet.paidAmount);
    sheet.status = sheet.dueBalance <= 0 ? 'DISBURSED' : 'PARTIAL';
    sheet.paymentMethod = paymentMethod;
    sheet.disbursedAt = new Date();
    sheet.updatedAt = new Date();

    // Mark carried-over prior sheets as CARRIED_OVER once current sheet is settled/disbursed
    if (Array.isArray(sheet.carriedOverSheetIds) && sheet.carriedOverSheetIds.length > 0) {
      this.memorySheets.forEach((s) => {
        if (s.tenantId === tenantId && sheet.carriedOverSheetIds.includes(s.id)) {
          s.status = 'CARRIED_OVER';
          s.dueBalance = 0;
          s.updatedAt = new Date();
        }
      });
    }

    // Deduct from active advances when disbursed
    if (Number(sheet.advanceLoanDeduction || 0) > 0) {
      let remDeduct = Number(sheet.advanceLoanDeduction);
      this.memoryAdvances.forEach((a) => {
        if (remDeduct <= 0) return;
        if (a.tenantId === tenantId && a.profileId === sheet.profileId && a.status === 'ACTIVE' && Number(a.remainingBalance || 0) > 0) {
          const take = Math.min(remDeduct, Number(a.remainingBalance));
          a.remainingBalance -= take;
          remDeduct -= take;
          if (a.remainingBalance <= 0) a.status = 'SETTLED';
        }
      });
    }

    // Step 28: Automatic expense voucher entry in the Institute Accounts Ledger
    try {
      const _expenseRepo_mod = require('./expense.repository');

      const expenseRepo = _expenseRepo_mod?.default || _expenseRepo_mod;
      const cat = expenseRepo.memoryCategories.find(c => c.tenantId === tenantId && (c.name.includes('Salary') || c.name.includes('Payroll') || c.name.includes('Staff')))
        || expenseRepo.memoryCategories[0] || { id: 'cat-payroll' };

      const tenantCode = sheet.payslipNumber?.split('-')[1] || 'SCHL';
      await expenseRepo.createVoucher(tenantId, tenantCode, {
        categoryId: cat.id,
        categoryName: cat.name || 'Staff Payroll',
        title: `স্টাফ বেতন বিতরণ: ${sheet.staffName} (${sheet.salaryMonthYear})`,
        amount: Number(sheet.netPayable),
        paymentMethod: paymentMethod || 'BANK_TRANSFER',
        paidTo: sheet.staffName,
        voucherDate: new Date(),
        remarks: `Payslip #${sheet.payslipNumber} disbursed via ${paymentMethod}`,
      });
    } catch (expErr) {
      logger.warn('[PayrollRepo] Could not record auto expense voucher:', expErr.message);
    }

    return sheet;
  }
}

export default new PayrollRepository();
