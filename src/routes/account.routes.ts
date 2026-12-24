const express = require('express');
const router = express.Router();

const _feeController_mod = require('../controllers/fee.controller');


const feeController = _feeController_mod?.default || _feeController_mod;
const _feeStructureController_mod = require('../controllers/feeStructure.controller');

const feeStructureController = _feeStructureController_mod?.default || _feeStructureController_mod;
const _expenseController_mod = require('../controllers/expense.controller');

const expenseController = _expenseController_mod?.default || _expenseController_mod;
const _payrollController_mod = require('../controllers/payroll.controller');

const payrollController = _payrollController_mod?.default || _payrollController_mod;
const _excelController_mod = require('../controllers/excel.controller');

const excelController = _excelController_mod?.default || _excelController_mod;
const { checkPermission } = require('../middlewares/permission.middleware');
const { uploadVoucherAttachment } = require('../middlewares/upload.middleware');

// --- Branded Accounts, Defaulters & Payroll Excel Export ---
router.get('/export-excel', checkPermission('fees.view'), (req, res, next) => excelController.exportAccounts(req, res, next));

// --- Invoicing & Fee Collection ---
router.get('/invoices/create', checkPermission('fees.manage'), (req, res, next) => feeController.create(req, res, next));
router.get('/invoices/bulk-generate', (req, res) => res.redirect('/accounts/invoices/create'));
router.post('/invoices/bulk-generate', checkPermission('fees.manage'), (req, res, next) => feeController.generateBulk(req, res, next));
router.post('/invoices', checkPermission('fees.manage'), (req, res, next) => feeController.store(req, res, next));
router.get('/invoices/:id/receipt-thermal', checkPermission('fees.collect'), (req, res, next) => feeController.receiptThermal(req, res, next));
router.get('/invoices/:id/receipt-a4', checkPermission('fees.collect'), (req, res, next) => feeController.receiptA4(req, res, next));
router.get('/receipts/:invoiceId/print', checkPermission('fees.collect'), (req, res, next) => {
  return req.query.format === 'a4'
    ? feeController.receiptA4(req, res, next)
    : feeController.receiptThermal(req, res, next);
});
router.get('/invoices/:id/collect-cash', (req, res) => res.redirect('/accounts/invoices/' + req.params.id));
router.post('/invoices/:id/collect-cash', checkPermission('fees.collect'), (req, res, next) => feeController.collectCash(req, res, next));
router.get('/invoices/:id', checkPermission('fees.view'), (req, res, next) => feeController.show(req, res, next));
router.get('/invoices', checkPermission('fees.view'), (req, res, next) => feeController.index(req, res, next));

// --- Smart POS Collection & Auto-Due Ledger (Step 37 & 38) ---
router.get('/student-pos/:studentId', checkPermission('fees.collect'), (req, res, next) => feeController.studentLedgerJson(req, res, next));
router.post('/collect-pos', checkPermission('fees.collect'), (req, res, next) => feeController.collectPosPayment(req, res, next));
router.get('/collect-fee/students', checkPermission('fees.collect'), (req, res, next) => feeController.searchStudentsJson(req, res, next));
router.get('/collect-fee/ledger/:studentId', checkPermission('fees.collect'), (req, res, next) => feeController.studentLedgerJson(req, res, next));
router.post('/collect-fee/transactions/:id/void', checkPermission('fees.manage'), (req, res, next) => feeController.voidPosTransaction(req, res, next));
router.get('/collect-fee', checkPermission('fees.collect'), (req, res, next) => feeController.collectFeePage(req, res, next));
router.post('/collect-fee', checkPermission('fees.collect'), (req, res, next) => feeController.collectPosPayment(req, res, next));
router.post('/ledger/sync-dues', checkPermission('fees.manage'), (req, res, next) => feeController.syncMissingMonthlyDues(req, res, next));

// --- Class Fee Structures & Smart Propagation Sync (Step 23) ---
router.post('/fee-structure/heads/:headId/billing', checkPermission('fees.manage'), (req, res, next) => feeStructureController.updateFeeHeadBilling(req, res, next));
router.get('/fee-structure', checkPermission('fees.manage'), (req, res, next) => feeStructureController.index(req, res, next));
router.get('/fee-structure/json', checkPermission('fees.manage'), (req, res, next) => feeStructureController.getJson(req, res, next));
router.post('/fee-structure', checkPermission('fees.manage'), (req, res, next) => feeStructureController.store(req, res, next));
router.put('/fee-structure/:id', checkPermission('fees.manage'), (req, res, next) => feeStructureController.update(req, res, next));
router.post('/fee-structure/:id/update', checkPermission('fees.manage'), (req, res, next) => feeStructureController.update(req, res, next));
router.delete('/fee-structure/:id', checkPermission('fees.manage'), (req, res, next) => feeStructureController.destroy(req, res, next));

// --- Fee Structures & Waivers Legacy Aliases ---
router.get('/fees/structures', checkPermission('fees.manage'), (req, res, next) => feeStructureController.index(req, res, next));
router.post('/fees/structures', checkPermission('fees.manage'), (req, res, next) => feeStructureController.store(req, res, next));
router.get('/fees/waivers', checkPermission('fees.manage'), (req, res, next) => feeController.waivers(req, res, next));
router.post('/fees/waivers', checkPermission('fees.manage'), (req, res, next) => feeController.assignWaiver(req, res, next));
router.get('/fees', checkPermission('fees.view'), (req, res, next) => feeController.index(req, res, next));

// --- Customizable Expense Heads (Categories), Daily Vouchers, P&L Ledger & Excel ---
router.get('/expense-categories', checkPermission('accounts.view'), (req, res, next) => expenseController.categoriesPage(req, res, next));
router.post('/expense-categories/presets', checkPermission('accounts.manage_categories'), (req, res, next) => expenseController.loadPresets(req, res, next));
router.post('/expense-categories/reorder', checkPermission('accounts.manage_categories'), (req, res, next) => expenseController.reorderCategories(req, res, next));
router.post('/expense-categories', checkPermission('accounts.manage_categories'), (req, res, next) => expenseController.createCategory(req, res, next));
router.put('/expense-categories/:id', checkPermission('accounts.manage_categories'), (req, res, next) => expenseController.updateCategory(req, res, next));
router.post('/expense-categories/:id/update', checkPermission('accounts.manage_categories'), (req, res, next) => expenseController.updateCategory(req, res, next));
router.post('/expense-categories/:id/toggle', checkPermission('accounts.manage_categories'), (req, res, next) => expenseController.toggleCategory(req, res, next));
router.delete('/expense-categories/:id', checkPermission('accounts.manage_categories'), (req, res, next) => expenseController.deleteCategory(req, res, next));
router.post('/expense-categories/:id/delete', checkPermission('accounts.manage_categories'), (req, res, next) => expenseController.deleteCategory(req, res, next));

router.get('/expenses/export-excel', checkPermission('accounts.view'), (req, res, next) => expenseController.exportExcel(req, res, next));
router.get('/expenses/:id/voucher', checkPermission('accounts.view'), (req, res, next) => expenseController.voucherPrint(req, res, next));
router.get('/expenses', checkPermission('accounts.view'), (req, res, next) => expenseController.index(req, res, next));
router.post('/expenses', checkPermission('expenses.create'), uploadVoucherAttachment, (req, res, next) => expenseController.store(req, res, next));
router.delete('/expenses/:id', checkPermission('expenses.delete'), (req, res, next) => expenseController.destroy(req, res, next));
router.post('/expenses/:id/delete', checkPermission('expenses.delete'), (req, res, next) => expenseController.destroy(req, res, next));

router.get('/ledger/export-excel', checkPermission('accounts.view'), (req, res, next) => expenseController.exportExcel(req, res, next));
router.get('/ledger', checkPermission('accounts.view'), (req, res, next) => expenseController.ledgerDashboard(req, res, next));
router.get('/balance-sheet', checkPermission('accounts.view'), (req, res, next) => expenseController.balanceSheet(req, res, next));

// --- Staff Payroll Management (Strictly Guarded) ---
router.get('/payroll/advances', checkPermission('payroll.view'), (req, res, next) => payrollController.listAdvances(req, res, next));
router.post('/payroll/advances', checkPermission('payroll.manage'), (req, res, next) => payrollController.createAdvance(req, res, next));
router.get('/payroll/:id/payslip', checkPermission('payroll.view'), (req, res, next) => payrollController.payslip(req, res, next));
router.get('/payroll/:id/disburse', (req, res) => res.redirect('/accounts/payroll'));
router.post('/payroll/:id/disburse', checkPermission('payroll.manage'), (req, res, next) => payrollController.disburse(req, res, next));
router.get('/payroll/generate', (req, res) => res.redirect('/accounts/payroll'));
router.post('/payroll/generate', checkPermission('payroll.manage'), (req, res, next) => payrollController.generate(req, res, next));
router.get('/payroll', checkPermission('payroll.view'), (req, res, next) => payrollController.index(req, res, next));

export default router;
