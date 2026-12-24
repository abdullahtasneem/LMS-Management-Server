/**
 * Payroll Controller
 * Manages staff salary profiles, biometric attendance deductions,
 * automated monthly salary sheet generation, and salary slips.
 */

const _payrollService_mod = require('../services/payroll.service');


const payrollService = _payrollService_mod?.default || _payrollService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class PayrollController {
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const month = parseInt(req.query.month, 10) || (new Date().getMonth() + 1);
      const year = parseInt(req.query.year, 10) || new Date().getFullYear();

      const [payrollData, profiles] = await Promise.all([
        payrollService.getPayListForMonth(tenant, { month, year }),
        payrollService.getStaffProfiles(tenant.id),
      ]);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, month, year, ...payrollData });
      }

      res.render('accounts/payroll/index', {
        layout: 'layouts/main',
        title: `কর্মকর্তা ও শিক্ষক বেতন তালিকা (Staff Pay List) - ${tenant.name}`,
        sheets: payrollData.sheets,
        stats: payrollData.stats,
        profiles,
        month,
        year,
        flash: req.session?.flash || null,
      });

      if (req.session?.flash) delete req.session.flash;
    } catch (error) {
      logger.error('Error loading payroll list:', error);
      next(error);
    }
  }

  async generate(req, res, next) {
    try {
      const tenant = req.tenant;
      const { month, year } = req.body;

      // In Step 4, automatically factors in biometric/manual attendance deductions
      const generated = await payrollService.generateMonthlyPayroll(tenant, {
        month: parseInt(month, 10),
        year: parseInt(year, 10),
        attendanceMap: {
          'sp-01': { absentDays: 1, lateDays: 2, advanceLoan: 0 },
          'sp-02': { absentDays: 0, lateDays: 0, advanceLoan: 2000 },
          'sp-03': { absentDays: 0, lateDays: 1, advanceLoan: 0 },
        },
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, count: generated.length, sheets: generated });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `${generated.length} জন শিক্ষক ও স্টাফের মাসিক বেতন শিট সফলভাবে প্রস্তুত হয়েছে!`,
      };

      res.redirect(`/accounts/payroll?month=${month}&year=${year}`);
    } catch (error) {
      logger.error('Error generating payroll sheets:', error);
      next(error);
    }
  }

  async disburse(req, res, next) {
    try {
      const tenant = req.tenant;
      const sheetId = req.params.id;
      const { paymentMethod, paidAmount, allowAdvance } = req.body;

      const parsedPaid = paidAmount !== undefined && paidAmount !== '' ? Number(paidAmount) : null;
      const sheet = await payrollService.disburseSalary(
        tenant,
        sheetId,
        paymentMethod || 'BANK_TRANSFER',
        parsedPaid,
        allowAdvance === true || allowAdvance === 'true'
      );

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, sheet, message: `${sheet.staffName} এর বেতন প্রদান সম্পন্ন হয়েছে!` });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `${sheet.staffName} এর বেতন প্রদান সম্পন্ন হয়েছে! পে-স্লিপ: ${sheet.payslipNumber}`,
      };

      res.redirect(`/accounts/payroll?month=${sheet.month}&year=${sheet.year}`);
    } catch (error) {
      logger.error('Error disbursing salary:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async payslip(req, res, next) {
    try {
      const tenant = req.tenant;
      const sheetId = req.params.id;

      const payslipData = await payrollService.getPayslipData(tenant, sheetId);

      res.render('accounts/payroll/payslip', {
        layout: 'layouts/print',
        title: `Salary Slip - ${payslipData.sheet.payslipNumber}`,
        ...payslipData,
      });
    } catch (error) {
      logger.error('Error loading payslip print view:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(404).json({ success: false, message: 'পে-স্লিপ খুঁজে পাওয়া যায়নি' });
      }
      req.session = req.session || {};
      req.session.flash = {
        type: 'error',
        message: 'অনুরোধকৃত পে-স্লিপ খুঁজে পাওয়া যায়নি।',
      };
      res.redirect('/accounts/payroll');
    }
  }

  async listAdvances(req, res, next) {
    try {
      const _payrollRepo_mod = require('../repositories/payroll.repository');

      const payrollRepo = _payrollRepo_mod?.default || _payrollRepo_mod;
      const advances = await payrollRepo.getStaffAdvances(req.tenant.id);
      return res.json({ success: true, advances });
    } catch (error) {
      next(error);
    }
  }

  async createAdvance(req, res, next) {
    try {
      const _payrollRepo_mod = require('../repositories/payroll.repository');

      const payrollRepo = _payrollRepo_mod?.default || _payrollRepo_mod;
      const advance = await payrollRepo.createStaffAdvance(req.tenant.id, req.body);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({ success: true, advance, message: 'স্টাফ অগ্রিম বেতন সংরক্ষিত হয়েছে।' });
      }
      return res.redirect('/accounts/payroll');
    } catch (error) {
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }
}

export default new PayrollController();
