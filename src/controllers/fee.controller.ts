/**
 * Fee Controller
 * Manages invoice directory, bulk invoice generator, manual cash collections,
 * fee structures, student waivers, and printable Thermal & A4 receipts.
 */

const _feeService_mod = require('../services/fee.service');


const feeService = _feeService_mod?.default || _feeService_mod;
const _feeLedgerService_mod = require('../services/feeLedger.service');

const feeLedgerService = _feeLedgerService_mod?.default || _feeLedgerService_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _academicService_mod = require('../services/academic.service');

const academicService = _academicService_mod?.default || _academicService_mod;
const { formatCurrency, formatDate, toBanglaNumber } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class FeeController {
  // =========================================================================
  // SMART POS COLLECTION & MONTH-WISE AUTO-DUE LEDGER (STEP 37)
  // =========================================================================

  async collectFeePage(req, res, next) {
    try {
      const tenant = req.tenant;
      const [{ students }, recentTransactions] = await Promise.all([
        studentRepository.findStudents(tenant.id, { limit: 100, page: 1 }),
        feeLedgerService.listRecentTransactions(tenant.id),
      ]);

      const initialStudentId = req.query.studentId || '';
      const initialProfile = initialStudentId
        ? await feeLedgerService.getStudentPosProfile(tenant, initialStudentId)
        : null;

      return res.render('accounts/fees/collect-pos', {
        layout: 'layouts/main',
        title: `স্মার্ট ফি কালেকশন POS - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'accounts-collect-fee',
        tenant,
        students: students || [],
        recentTransactions,
        initialProfile,
        userRole: req.user?.role || 'CASHIER',
      });
    } catch (error) {
      logger.error('Error loading Smart POS page:', error);
      next(error);
    }
  }

  async searchStudentsJson(req, res) {
    try {
      const tenant = req.tenant;
      const q = String(req.query.q || '').trim().toLowerCase();
      const { students } = await studentRepository.findStudents(tenant.id, { limit: 500, page: 1 });
      const filtered = (students || [])
        .filter((s) => {
          if (!q) return true;
          const enr = s.enrollments?.[0] || {};
          const g = s.guardians?.[0] || {};
          const hay = [
            s.studentIdCode,
            s.user?.fullName,
            s.user?.fullNameBn,
            enr.className,
            enr.classNameBn,
            String(enr.rollNumber || ''),
            g.fatherPhone,
            g.phone,
            s.emergencyPhone,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
        .slice(0, 20)
        .map((s) => {
          const enr = s.enrollments?.[0] || {};
          const g = s.guardians?.[0] || {};
          return {
            id: s.id,
            studentIdCode: s.studentIdCode,
            fullName: s.user?.fullName || s.fullName,
            fullNameBn: s.user?.fullNameBn || s.fullNameBn,
            className: enr.academicClass?.nameBn || enr.classNameBn || enr.className || '',
            rollNumber: enr.rollNumber || '',
            phone: g.fatherPhone || g.phone || s.emergencyPhone || '',
          };
        });
      return res.json({ success: true, students: filtered });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async studentLedgerJson(req, res) {
    try {
      const tenant = req.tenant;
      const year = parseInt(req.query.year, 10) || new Date().getFullYear();
      const profile = await feeLedgerService.getStudentPosProfile(tenant, req.params.studentId, { year });
      if (!profile) {
        return res.status(404).json({ success: false, message: 'শিক্ষার্থী পাওয়া যায়নি।' });
      }
      return res.json({ success: true, ...profile });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async collectPosPayment(req, res) {
    try {
      const result = await feeLedgerService.collectPosPayment(req.tenant, req.user, req.body);
      return res.status(201).json({
        success: true,
        message: `ফি সফলভাবে আদায় হয়েছে! রসিদ নং: ${result.transaction.receiptNumber}`,
        ...result,
      });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async syncMissingMonthlyDues(req, res) {
    try {
      const year = parseInt(req.body?.year, 10) || new Date().getFullYear();
      const result = await feeLedgerService.syncAllMissingMonthlyDues(req.tenant, { year });
      return res.json({
        success: true,
        message: `${result.studentsProcessed} জন শিক্ষার্থীর জন্য ${result.createdCount} টি বকেয়া লেজার এন্ট্রি সমন্বয় করা হয়েছে।`,
        ...result,
      });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async voidPosTransaction(req, res) {
    try {
      if (!['INSTITUTE_ADMIN', 'SUPER_ADMIN'].includes(req.user?.role)) {
        return res.status(403).json({
          success: false,
          message: 'শুধুমাত্র Institute Admin রসিদ বাতিল (Void) করতে পারবেন।',
        });
      }
      const tx = await feeLedgerService.voidTransaction(
        req.tenant.id,
        req.params.id,
        req.user,
        req.body?.reason || 'Voided by Institute Admin'
      );
      return res.json({ success: true, transaction: tx, message: `রসিদ (${tx.receiptNumber}) বাতিল করা হয়েছে।` });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const { status, month, year, search } = req.query;

      const result = await feeService.listInvoices(tenant.id, {
        status,
        month,
        year,
        search,
      });

      res.render('accounts/invoices/index', {
        layout: 'layouts/main',
        title: `${res.locals.__('nav.fees')} - ${tenant.name}`,
        invoices: result.invoices,
        stats: result.stats,
        filters: { status, month, year, search },
      });
    } catch (error) {
      logger.error('Error loading invoices list:', error);
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const tenant = req.tenant;
      const [academicData, feeHeads, classFees, studentResult] = await Promise.all([
        academicService.getDashboardData(tenant.id, tenant.instituteType),
        feeService.getFeeHeads(tenant.id),
        feeService.getClassFeeStructures(tenant.id),
        studentRepository.findStudents(tenant.id, { limit: 500, page: 1 }),
      ]);

      const studentIdCode = req.query.studentIdCode || '';
      const students = (studentResult?.students || []).map((s) => {
        const enr = s.enrollments?.[0] || {};
        return {
          id: s.id,
          studentIdCode: s.studentIdCode,
          fullName: s.user?.fullName || s.fullName || '',
          fullNameBn: s.user?.fullNameBn || s.fullNameBn || s.user?.fullName || '',
          classId: enr.classId || s.classId || '',
          className: enr.academicClass?.nameBn || enr.classNameBn || enr.className || '',
          rollNumber: enr.rollNumber || '',
        };
      });

      res.render('accounts/invoices/create', {
        layout: 'layouts/main',
        title: `নতুন ফি ইনভয়েস ও রিসিট তৈরি - ${tenant.name}`,
        tenant,
        classes: academicData.classes || [],
        feeHeads: feeHeads || [],
        classFees: classFees || [],
        students,
        studentIdCode,
      });
    } catch (error) {
      logger.error('Error rendering invoice create view:', error);
      next(error);
    }
  }

  async store(req, res, next) {
    try {
      const tenant = req.tenant;
      const invoiceData = { ...req.body };
      const payAndPrint = invoiceData.actionType === 'PAY_AND_PRINT' || invoiceData.receivePaymentNow === 'true';

      if (payAndPrint) {
        const itemsArr = Array.isArray(invoiceData.items) ? invoiceData.items : [];
        const subtotal = itemsArr.reduce((s, it) => s + (Number(it.amount) || 0), 0);
        const waiver = Number(invoiceData.waiverAmount || 0);
        const netTotal = Math.max(0, subtotal - waiver);
        invoiceData.status = 'PAID';
        invoiceData.paidAmount = netTotal;
        invoiceData.totalAmount = netTotal;
        invoiceData.paidAt = new Date();
      }

      const invoice = await feeService.createInvoice(tenant, invoiceData);
      if (payAndPrint) {
        invoice.status = 'PAID';
        invoice.paidAmount = invoice.totalAmount;
        invoice.paidAt = new Date();
        invoice.paymentMethod = invoiceData.paymentMethod || 'CASH';
      }

      if (req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'))) {
        return res.status(201).json({
          success: true,
          invoice,
          printUrl: payAndPrint ? `/admin/accounts/receipts/${invoice.id}/print` : null,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: payAndPrint
          ? `পেমেন্ট গৃহীত হয়েছে ও রিসিট প্রস্তুত! নম্বর: ${invoice.invoiceNumber}`
          : `ইনভয়েস সফলভাবে তৈরি হয়েছে! নম্বর: ${invoice.invoiceNumber}`,
      };

      if (payAndPrint) {
        return res.redirect(`/admin/accounts/receipts/${invoice.id}/print`);
      }
      return res.redirect(`/accounts/invoices/${invoice.id}`);
    } catch (error) {
      logger.error('Error creating invoice:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async generateBulk(req, res, next) {
    try {
      const tenant = req.tenant;
      const { classId, month, year } = req.body;

      const invoices = await feeService.generateClassInvoices(tenant, { classId, month, year });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, count: invoices.length, invoices });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `${invoices.length} জন শিক্ষার্থীর জন্য মাসিক ফি ইনভয়েস সফলভাবে জেনারেট হয়েছে!`,
      };

      res.redirect('/accounts/invoices');
    } catch (error) {
      logger.error('Error generating bulk invoices:', error);
      next(error);
    }
  }

  async show(req, res, next) {
    try {
      const tenant = req.tenant;
      const invoiceId = req.params.id;

      const invoice = await feeService.getInvoiceDetails(tenant.id, invoiceId);

      res.render('accounts/invoices/show', {
        layout: 'layouts/main',
        title: `${invoice.invoiceNumber} - ${tenant.name}`,
        invoice,
        flash: req.session?.flash || null,
      });

      if (req.session?.flash) delete req.session.flash;
    } catch (error) {
      logger.error('Error loading invoice details:', error);
      next(error);
    }
  }

  async collectCash(req, res, next) {
    try {
      const tenant = req.tenant;
      const invoiceId = req.params.id;
      const { amount, notes } = req.body;

      const result = await feeService.recordCashPayment(tenant, invoiceId, {
        amount,
        notes,
        method: 'CASH',
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, ...result });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `নগদ টাকা গ্রহণ সফল হয়েছে! মানি রিসিট নং: ${result.receiptNumber}`,
      };

      res.redirect(`/accounts/invoices/${invoiceId}`);
    } catch (error) {
      logger.error('Error collecting cash payment:', error);
      next(error);
    }
  }

  async receiptThermal(req, res, next) {
    try {
      const tenant = req.tenant;
      const invoiceId = req.params.id || req.params.invoiceId;
      const receiptNumber = req.query.receiptNumber || null;

      const receiptData = await feeService.getReceiptData(tenant, invoiceId, receiptNumber, req);

      res.render('accounts/invoices/receipt-thermal', {
        layout: 'layouts/print',
        title: `POS Receipt - ${receiptData.transaction.receiptNumber}`,
        ...receiptData,
        formatCurrency,
        formatDate,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error loading thermal receipt:', error);
      next(error);
    }
  }

  async receiptA4(req, res, next) {
    try {
      const tenant = req.tenant;
      const invoiceId = req.params.id || req.params.invoiceId;
      const receiptNumber = req.query.receiptNumber || null;

      const receiptData = await feeService.getReceiptData(tenant, invoiceId, receiptNumber, req);

      res.render('accounts/invoices/receipt-a4', {
        layout: 'layouts/print',
        title: `Money Receipt - ${receiptData.transaction.receiptNumber}`,
        ...receiptData,
        formatCurrency,
        formatDate,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error loading A4 receipt:', error);
      next(error);
    }
  }

  async feeStructures(req, res, next) {
    try {
      const tenant = req.tenant;
      const classId = req.query.classId || null;

      const [structures, feeHeads, academicData] = await Promise.all([
        feeService.getFeeStructures(tenant.id, classId),
        feeService.getFeeHeads(tenant.id),
        academicService.getDashboardData(tenant.id, tenant.instituteType),
      ]);

      const unpaidCount = classId ? await feeService.getUnpaidInvoicesCountForClass(tenant.id, classId) : 0;
      const stats = {
        totalStructures: structures.length,
        totalClasses: (academicData.classes || []).length,
        activeHeads: feeHeads.length,
        avgTuition: 1500,
        unpaidInvoicesCount: unpaidCount,
      };

      res.render('accounts/fees/structures', {
        layout: 'layouts/main',
        title: `ফি স্ট্রাকচার কনফিগারেশন - ${tenant.name}`,
        structures,
        feeHeads,
        classes: academicData.classes || [],
        stats,
        selectedClassId: classId,
        filters: { classId },
      });
    } catch (error) {
      next(error);
    }
  }

  async saveFeeStructure(req, res, next) {
    try {
      const tenant = req.tenant;
      const structure = await feeService.saveFeeStructure(tenant.id, req.body);
      res.json({ success: true, structure });
    } catch (error) {
      next(error);
    }
  }

  async waivers(req, res, next) {
    try {
      const tenant = req.tenant;
      const waivers = await feeService.getStudentWaivers(tenant.id);
      res.json({ success: true, waivers });
    } catch (error) {
      next(error);
    }
  }

  async assignWaiver(req, res, next) {
    try {
      const tenant = req.tenant;
      const waiver = await feeService.assignWaiver(tenant.id, req.body);
      res.status(201).json({ success: true, waiver });
    } catch (error) {
      next(error);
    }
  }
}

export default new FeeController();
