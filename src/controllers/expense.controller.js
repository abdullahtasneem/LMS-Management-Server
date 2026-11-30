/**
 * Expense Controller
 * Manages daily income & expense ledger, vouchers, and Balance Sheet statements.
 */

const expenseService = require('../services/expense.service');
const logger = require('../utils/logger');

class ExpenseController {
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const { categoryId, paymentMethod, search } = req.query;

      const [result, categories] = await Promise.all([
        expenseService.listVouchers(tenant.id, { categoryId, paymentMethod, search }),
        expenseService.getCategories(tenant.id),
      ]);

      res.render('accounts/expenses/index', {
        layout: 'layouts/main',
        title: `দৈনিক আয়-ব্যয় হিসাব (Ledger) - ${tenant.name}`,
        vouchers: result.vouchers,
        totalAmount: result.totalAmount,
        categories,
        filters: { categoryId, paymentMethod, search },
      });
    } catch (error) {
      logger.error('Error loading expenses ledger:', error);
      next(error);
    }
  }

  async store(req, res, next) {
    try {
      const tenant = req.tenant;
      const voucher = await expenseService.createVoucher(tenant, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({ success: true, voucher });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `ভাউচার সফলভাবে সংরক্ষণ করা হয়েছে! নম্বর: ${voucher.voucherNumber}`,
      };

      res.redirect('/accounts/expenses');
    } catch (error) {
      logger.error('Error recording expense voucher:', error);
      next(error);
    }
  }

  async balanceSheet(req, res, next) {
    try {
      const tenant = req.tenant;
      const balanceSheet = await expenseService.getBalanceSheet(tenant);

      res.render('accounts/reports/balance-sheet', {
        layout: 'layouts/main',
        title: `ব্যালেন্স শিট ও আর্থিক বিবরণী - ${tenant.name}`,
        balanceSheet,
      });
    } catch (error) {
      logger.error('Error generating balance sheet:', error);
      next(error);
    }
  }
}

module.exports = new ExpenseController();
