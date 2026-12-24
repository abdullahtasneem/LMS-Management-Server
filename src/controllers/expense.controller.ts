/**
 * Expense Controller
 * Manages 100% Customizable Expense Heads (ExpenseCategory),
 * Daily Expense Vouchers with attachments & budget alerts,
 * Printable Debit/Payment Vouchers, Category-Wise P&L Ledger, and Excel Export.
 */

const _expenseService_mod = require('../services/expense.service');


const expenseService = _expenseService_mod?.default || _expenseService_mod;
const _excelService_mod = require('../services/excelService');

const excelService = _excelService_mod?.default || _excelService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

function wantsJson(req) {
  if (req.query.format === 'json' || req.xhr) return true;
  const accept = req.headers.accept || '';
  return accept.includes('application/json') && !accept.includes('text/html');
}

class ExpenseController {
  // =========================================================================
  // 1. CUSTOMIZABLE EXPENSE HEADS (CATEGORIES) CRUD
  // =========================================================================

  async categoriesPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const categories = await expenseService.getCategories(tenant.id);

      if (wantsJson(req)) {
        return res.json({ success: true, categories });
      }

      res.render('accounts/expense-categories/index', {
        layout: 'layouts/main',
        title: `খরচের খাত ব্যবস্থাপনা (Expense Heads) - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'accounts-expense-categories',
        tenant,
        categories,
      });
    } catch (error) {
      logger.error('Error loading expense categories:', error);
      next(error);
    }
  }

  async createCategory(req, res, next) {
    try {
      const tenant = req.tenant;
      const category = await expenseService.createCategory(tenant.id, req.body);

      if (wantsJson(req)) {
        return res.status(201).json({ success: true, category });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: `নতুন খরচের খাত "${category.nameBn || category.nameEn}" সফলভাবে যুক্ত হয়েছে।`,
        };
      }
      return res.redirect('/admin/accounts/expense-categories');
    } catch (error) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: error.message });
      }
      if (req.session) {
        req.session.flash = { type: 'error', message: error.message };
      }
      return res.redirect('/admin/accounts/expense-categories');
    }
  }

  async updateCategory(req, res, next) {
    try {
      const tenant = req.tenant;
      const category = await expenseService.updateCategory(tenant.id, req.params.id, req.body);

      if (wantsJson(req)) {
        return res.json({ success: true, category });
      }

      if (req.session) {
        req.session.flash = { type: 'success', message: 'খরচের খাত সফলভাবে আপডেট হয়েছে।' };
      }
      return res.redirect('/admin/accounts/expense-categories');
    } catch (error) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: error.message });
      }
      if (req.session) {
        req.session.flash = { type: 'error', message: error.message };
      }
      return res.redirect('/admin/accounts/expense-categories');
    }
  }

  async toggleCategory(req, res, next) {
    try {
      const tenant = req.tenant;
      const category = await expenseService.toggleCategoryActive(tenant.id, req.params.id);

      if (wantsJson(req)) {
        return res.json({ success: true, category });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: category.isActive
            ? `"${category.nameBn}" খাতটি সক্রিয় করা হয়েছে।`
            : `"${category.nameBn}" খাতটি নিষ্ক্রিয় (Hide) করা হয়েছে।`,
        };
      }
      return res.redirect('/admin/accounts/expense-categories');
    } catch (error) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: error.message });
      }
      if (req.session) {
        req.session.flash = { type: 'error', message: error.message };
      }
      return res.redirect('/admin/accounts/expense-categories');
    }
  }

  async reorderCategories(req, res, next) {
    try {
      const tenant = req.tenant;
      const orderedIds = Array.isArray(req.body.orderedIds) ? req.body.orderedIds : [];
      const categories = await expenseService.reorderCategories(tenant.id, orderedIds);
      return res.json({ success: true, categories });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteCategory(req, res, next) {
    try {
      const tenant = req.tenant;
      await expenseService.deleteCategory(tenant.id, req.params.id);

      if (wantsJson(req)) {
        return res.json({ success: true, deleted: true });
      }

      if (req.session) {
        req.session.flash = { type: 'success', message: 'খরচের খাতটি স্থায়ীভাবে মুছে ফেলা হয়েছে।' };
      }
      return res.redirect('/admin/accounts/expense-categories');
    } catch (error) {
      if (wantsJson(req)) {
        return res.status(error.statusCode || 400).json({
          success: false,
          code: error.code || 'DELETE_FAILED',
          canDeactivate: error.code === 'HAS_VOUCHERS',
          message: error.message,
        });
      }
      if (req.session) {
        req.session.flash = { type: 'error', message: error.message };
      }
      return res.redirect('/admin/accounts/expense-categories');
    }
  }

  async loadPresets(req, res, next) {
    try {
      const tenant = req.tenant;
      const created = await expenseService.loadRecommendedPresets(tenant);

      if (wantsJson(req)) {
        return res.json({ success: true, createdCount: created.length, created });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: `${created.length} টি প্রস্তাবিত খরচের খাত যুক্ত করা হয়েছে। আপনি চাইলে এগুলো এডিট বা ডিলিট করতে পারবেন।`,
        };
      }
      return res.redirect('/admin/accounts/expense-categories');
    } catch (error) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  // =========================================================================
  // 2. DAILY EXPENSE ENTRY, VOUCHERS & PRINTABLE PAYMENT VOUCHER
  // =========================================================================

  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const { categoryId, paymentMethod, search, period, fromDate, toDate } = req.query;

      const [result, allCategories, activeCategories] = await Promise.all([
        expenseService.listVouchers(tenant.id, { categoryId, paymentMethod, search, period, fromDate, toDate }),
        expenseService.getCategories(tenant.id),
        expenseService.getCategories(tenant.id, { activeOnly: true }),
      ]);

      if (wantsJson(req)) {
        return res.json({
          success: true,
          vouchers: result.vouchers,
          totalAmount: result.totalAmount,
          categories: allCategories,
          activeCategories,
        });
      }

      res.render('accounts/expenses/index', {
        layout: 'layouts/main',
        title: `দৈনিক আয়-ব্যয় হিসাব (Expenses) - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'accounts-expenses',
        tenant,
        vouchers: result.vouchers,
        totalAmount: result.totalAmount,
        categories: activeCategories,
        allCategories,
        filters: { categoryId, paymentMethod, search, period, fromDate, toDate },
      });
    } catch (error) {
      logger.error('Error loading expenses ledger:', error);
      next(error);
    }
  }

  async store(req, res, next) {
    try {
      const tenant = req.tenant;
      const payload = {
        ...req.body,
        attachmentUrl: req.uploadedVoucherUrl || req.body.attachmentUrl || null,
        preparedBy: req.body.preparedBy || req.user?.fullName || 'Accountant',
      };
      const { voucher, budgetAlert } = await expenseService.createVoucher(tenant, payload);

      if (wantsJson(req)) {
        return res.status(201).json({ success: true, voucher, budgetAlert });
      }

      if (req.session) {
        req.session.flash = {
          type: budgetAlert?.exceeded ? 'warning' : 'success',
          message: budgetAlert?.exceeded
            ? `ভাউচার (${voucher.voucherNumber}) সংরক্ষিত হয়েছে। ${budgetAlert.message}`
            : `ভাউচার সফলভাবে সংরক্ষণ করা হয়েছে! নম্বর: ${voucher.voucherNumber}`,
        };
      }

      return res.redirect('/admin/accounts/expenses');
    } catch (error) {
      logger.error('Error recording expense voucher:', error);
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: error.message });
      }
      if (req.session) {
        req.session.flash = { type: 'error', message: error.message };
      }
      return res.redirect('/admin/accounts/expenses');
    }
  }

  async destroy(req, res, next) {
    try {
      const deleted = await expenseService.deleteVoucher(req.tenant.id, req.params.id);
      if (!deleted) {
        if (wantsJson(req)) return res.status(404).json({ success: false, message: 'ভাউচার পাওয়া যায়নি।' });
        return res.redirect('/admin/accounts/expenses');
      }

      if (wantsJson(req)) {
        return res.json({ success: true, deleted: true });
      }
      if (req.session) {
        req.session.flash = { type: 'success', message: 'খরচের ভাউচারটি মুছে ফেলা হয়েছে।' };
      }
      return res.redirect('/admin/accounts/expenses');
    } catch (error) {
      next(error);
    }
  }

  async voucherPrint(req, res, next) {
    try {
      const tenant = req.tenant;
      const payload = await expenseService.getVoucherPrintPayload(tenant, req.params.id, req);
      if (!payload) {
        return res.status(404).render('errors/404', {
          layout: 'layouts/main',
          title: 'ভাউচার পাওয়া যায়নি',
          message: 'অনুরোধকৃত পেমেন্ট ভাউচারটি খুঁজে পাওয়া যায়নি।',
        });
      }

      const printFormat = req.query.format === 'thermal' ? 'THERMAL_80MM' : 'HALF_A4';

      return res.render('accounts/expenses/voucher-print', {
        layout: false,
        tenant,
        voucher: payload.voucher,
        letterhead: payload.letterhead,
        verifyUrl: payload.verifyUrl,
        qrCodeDataURI: payload.qrCodeDataURI,
        printFormat,
      });
    } catch (error) {
      logger.error('Error printing payment voucher:', error);
      next(error);
    }
  }

  // =========================================================================
  // 3. CATEGORY-WISE P&L LEDGER DASHBOARD & EXCEL EXPORT
  // =========================================================================

  async ledgerDashboard(req, res, next) {
    try {
      const tenant = req.tenant;
      const { period, fromDate, toDate, categoryId } = req.query;
      const [balanceSheet, categories] = await Promise.all([
        expenseService.getBalanceSheet(tenant, { period, fromDate, toDate, categoryId }),
        expenseService.getCategories(tenant.id),
      ]);

      if (wantsJson(req)) {
        return res.json({ success: true, balanceSheet, categories });
      }

      return res.render('accounts/reports/ledger', {
        layout: 'layouts/main',
        title: `খাতভিত্তিক আয়-ব্যয় ও লাভ-ক্ষতি (P&L Ledger) - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'accounts-ledger',
        tenant,
        balanceSheet,
        categories,
        filters: { period: period || 'all', fromDate: fromDate || '', toDate: toDate || '', categoryId: categoryId || '' },
      });
    } catch (error) {
      logger.error('Error loading P&L ledger:', error);
      next(error);
    }
  }

  async balanceSheet(req, res, next) {
    try {
      const tenant = req.tenant;
      const balanceSheet = await expenseService.getBalanceSheet(tenant, req.query);

      if (wantsJson(req)) {
        return res.json({ success: true, balanceSheet });
      }

      res.render('accounts/reports/balance-sheet', {
        layout: 'layouts/main',
        title: `ব্যালেন্স শিট ও আর্থিক বিবরণী - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'accounts-balance-sheet',
        tenant,
        balanceSheet,
      });
    } catch (error) {
      logger.error('Error generating balance sheet:', error);
      next(error);
    }
  }

  async exportExcel(req, res, next) {
    try {
      const tenant = req.tenant;
      const { period, fromDate, toDate, categoryId } = req.query;
      const balanceSheet = await expenseService.getBalanceSheet(tenant, { period, fromDate, toDate, categoryId });

      const workbook = await excelService.buildExpensePnlWorkbook(tenant, balanceSheet);
      const buffer = await workbook.xlsx.writeBuffer();

      const filename = `Expense_PnL_${tenant.code || 'EMS'}_${new Date().toISOString().slice(0, 10)}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(Buffer.from(buffer));
    } catch (error) {
      logger.error('Error exporting Expense P&L Excel:', error);
      next(error);
    }
  }
}

export default new ExpenseController();
