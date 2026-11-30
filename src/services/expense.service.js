/**
 * Expense & Financial Ledger Service
 * Manages income and expense vouchers, categories, and institutional Balance Sheet.
 */

const expenseRepository = require('../repositories/expense.repository');
const feeRepository = require('../repositories/fee.repository');
const logger = require('../utils/logger');

class ExpenseService {
  async getCategories(tenantId) {
    return expenseRepository.getCategories(tenantId);
  }

  async listVouchers(tenantId, filters = {}) {
    return expenseRepository.findVouchers(tenantId, filters);
  }

  async createVoucher(tenant, voucherData) {
    return expenseRepository.createVoucher(tenant.id, tenant.code, voucherData);
  }

  async getBalanceSheet(tenant, fromDate = null, toDate = null) {
    return expenseRepository.getBalanceSheet(tenant.id, feeRepository, fromDate, toDate);
  }
}

module.exports = new ExpenseService();
