/**
 * Payroll Service
 * Orchestrates monthly staff salary generation, factors in biometric attendance deductions,
 * advance loans, disburse workflows, and generates printable payslips.
 */

const _payrollRepository_mod = require('../repositories/payroll.repository');


const payrollRepository = _payrollRepository_mod?.default || _payrollRepository_mod;
const { generateQRCodeDataURI } = require('./qrService');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class PayrollService {
  async getStaffProfiles(tenantId) {
    return payrollRepository.getStaffProfiles(tenantId);
  }

  async getSalarySheets(tenantId, filters = {}) {
    return payrollRepository.findSalarySheets(tenantId, filters);
  }

  async getPayListForMonth(tenant, { month, year }) {
    return payrollRepository.getPayListForMonth(tenant.id, tenant.code, { month, year });
  }

  /**
   * Generates automated monthly payroll factoring in smart attendance deductions
   */
  async generateMonthlyPayroll(tenant, { month, year, attendanceMap = {} }) {
    const m = parseInt(month, 10) || new Date().getMonth() + 1;
    const y = parseInt(year, 10) || new Date().getFullYear();
    return payrollRepository.generateMonthlyPayroll(tenant.id, tenant.code, m, y, attendanceMap);
  }

  async disburseSalary(tenant, sheetId, paymentMethod = 'BANK_TRANSFER', paidAmount = null, allowAdvance = false) {
    return payrollRepository.disburseSalary(tenant.id, sheetId, paymentMethod, paidAmount, allowAdvance);
  }

  async getPayslipData(tenant, sheetId) {
    const { sheets } = await payrollRepository.findSalarySheets(tenant.id);
    const sheet = sheets.find(s => s.id === sheetId || s.payslipNumber === sheetId);
    if (!sheet) {
      const error = new Error('Salary sheet not found');
      error.status = 404;
      throw error;
    }

    const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
    const verifyUrl = `http://${tenant.subdomain}.${baseDomain}/verify/payslip/${sheet.payslipNumber}`;
    const qrCodeDataURI = generateQRCodeDataURI(verifyUrl, { size: 120 });

    return {
      tenant,
      sheet,
      qrCodeDataURI,
      verifyUrl,
    };
  }
}

export default new PayrollService();
