/**
 * Expense & Financial Ledger Service
 * Manages customizable Expense Heads, daily vouchers with QR verification & budget alerts,
 * and institutional P&L / Balance Sheet analytics.
 */

const _expenseRepository_mod = require('../repositories/expense.repository');


const expenseRepository = _expenseRepository_mod?.default || _expenseRepository_mod;
const _feeRepository_mod = require('../repositories/fee.repository');

const feeRepository = _feeRepository_mod?.default || _feeRepository_mod;
const _noticeRepository_mod = require('../repositories/notice.repository');

const noticeRepository = _noticeRepository_mod?.default || _noticeRepository_mod;
const { generateQRCodeDataURI } = require('./qrService');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class ExpenseService {
  async getCategories(tenantId, options = {}) {
    return expenseRepository.getCategories(tenantId, options);
  }

  async createCategory(tenantId, data) {
    return expenseRepository.createCategory(tenantId, data);
  }

  async updateCategory(tenantId, id, data) {
    return expenseRepository.updateCategory(tenantId, id, data);
  }

  async toggleCategoryActive(tenantId, id) {
    return expenseRepository.toggleCategoryActive(tenantId, id);
  }

  async reorderCategories(tenantId, orderedIds) {
    return expenseRepository.reorderCategories(tenantId, orderedIds);
  }

  async deleteCategory(tenantId, id) {
    return expenseRepository.deleteCategory(tenantId, id);
  }

  async loadRecommendedPresets(tenant) {
    return expenseRepository.loadRecommendedPresets(tenant.id, tenant.instituteType);
  }

  async listVouchers(tenantId, filters = {}) {
    return expenseRepository.findVouchers(tenantId, filters);
  }

  async findVoucherById(tenantId, id) {
    return expenseRepository.findVoucherById(tenantId, id);
  }

  async findVoucherByVerifyToken(token) {
    return expenseRepository.findVoucherByVerifyToken(token);
  }

  async createVoucher(tenant, voucherData) {
    return expenseRepository.createVoucher(tenant.id, tenant.code, voucherData);
  }

  async deleteVoucher(tenantId, id) {
    return expenseRepository.deleteVoucher(tenantId, id);
  }

  async getVoucherPrintPayload(tenant, voucherId, req = null) {
    const voucher = await expenseRepository.findVoucherById(tenant.id, voucherId);
    if (!voucher) return null;

    let letterhead = null;
    try {
      letterhead = await noticeRepository.getLetterheadConfig(tenant);
    } catch (e) {
      logger.debug('Letterhead fallback for voucher print');
    }

    const baseUrl = req ? `${req.protocol}://${req.get('host')}` : `https://${tenant.subdomain || 'school'}.rizexems.com`;
    const verifyUrl = `${baseUrl}/verify/voucher/${voucher.verifyToken || voucher.voucherNumber}`;
    const qrCodeDataURI = generateQRCodeDataURI(verifyUrl, { size: 110 });

    return {
      voucher,
      letterhead,
      verifyUrl,
      qrCodeDataURI,
    };
  }

  async getBalanceSheet(tenant, filters = {}) {
    let payrollRepo = null;
    try {
      payrollRepo = require('../repositories/payroll.repository');
    } catch (e) {
      payrollRepo = null;
    }
    return expenseRepository.getBalanceSheet(tenant.id, feeRepository, filters, payrollRepo);
  }
}

export default new ExpenseService();
