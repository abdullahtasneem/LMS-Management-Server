/**
 * Staff Payroll & Salary Repository
 * Tracks teacher and staff salary profiles, biometric attendance deductions,
 * advance loans, automated monthly salary sheet generation, and salary slips.
 */

const BaseRepository = require('./base.repository');
const logger = require('../utils/logger');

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
  }

  async getStaffProfiles(tenantId) {
    try {
      const hrRepo = require('./hr.repository');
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
    const totalDeductions = list.reduce((sum, s) => sum + Number(s.totalDeductions || 0), 0);
    const totalNet = list.reduce((sum, s) => sum + Number(s.netPayable || 0), 0);

    return {
      sheets: list,
      count: list.length,
      stats: {
        totalGross,
        totalDeductions,
        totalNet,
      },
    };
  }

  /**
   * Generates automated monthly payroll factoring in absenteeism and advance loans
   */
  async generateMonthlyPayroll(tenantId, tenantCode, month, year, attendanceMap = {}) {
    const profiles = await this.getStaffProfiles(tenantId);
    const generated = [];
    const salaryMonthYear = `${year}-${String(month).padStart(2, '0')}`;
    const totalDaysInMonth = new Date(year, month, 0).getDate(); // 28, 29, 30 or 31

    for (let i = 0; i < profiles.length; i++) {
      const p = profiles[i];
      const seq = String(i + 1).padStart(3, '0');
      const payslipNumber = `SLIP-${tenantCode}-${year}-${String(month).padStart(2, '0')}-${seq}`;

      // Check attendance deductions
      const attendance = attendanceMap[p.id] || { absentDays: 0, lateDays: 0, advanceLoan: 0 };
      const absentDays = attendance.absentDays || 0;
      const lateDays = attendance.lateDays || 0;
      const advanceLoan = Number(attendance.advanceLoan || 0);

      const allowancesTotal = Number(p.houseRent || 0) + Number(p.medicalAllowance || 0) + Number(p.transportAllowance || 0) + Number(p.specialAllowance || 0);
      const grossSalary = Number(p.basicSalary) + allowancesTotal;

      // Daily salary rate based on basic salary
      const dailyRate = Number(p.basicSalary) / totalDaysInMonth;
      // 3 late marks equal 1 day salary deduction in Bangladesh institution rules
      const lateDayEquivalent = Math.floor(lateDays / 3);
      const attendanceDeduction = Math.round((absentDays + lateDayEquivalent) * dailyRate);

      const totalDeductions = attendanceDeduction + advanceLoan;
      const netPayable = Math.max(0, grossSalary - totalDeductions);

      // Check existing sheet for this month
      const existingIdx = this.memorySheets.findIndex(
        s => s.tenantId === tenantId && s.profileId === p.id && s.salaryMonthYear === salaryMonthYear
      );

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
        netPayable,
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

  async disburseSalary(tenantId, sheetId, paymentMethod = 'BANK_TRANSFER') {
    const sheet = this.memorySheets.find(s => s.tenantId === tenantId && s.id === sheetId);
    if (!sheet) throw new Error('Salary sheet record not found');

    sheet.status = 'DISBURSED';
    sheet.paymentMethod = paymentMethod;
    sheet.disbursedAt = new Date();
    sheet.updatedAt = new Date();

    // Step 28: Automatic expense voucher entry in the Institute Accounts Ledger
    try {
      const expenseRepo = require('./expense.repository');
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

module.exports = new PayrollRepository();
