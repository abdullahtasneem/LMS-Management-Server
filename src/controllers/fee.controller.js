/**
 * Fee Controller
 * Manages invoice directory, bulk invoice generator, manual cash collections,
 * fee structures, student waivers, and printable Thermal & A4 receipts.
 */

const feeService = require('../services/fee.service');
const academicService = require('../services/academic.service');
const { formatCurrency, formatDate, toBanglaNumber } = require('../utils/helpers');
const logger = require('../utils/logger');

class FeeController {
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
      const [academicData, feeHeads] = await Promise.all([
        academicService.getDashboardData(tenant.id, tenant.instituteType),
        feeService.getFeeHeads(tenant.id),
      ]);

      const studentIdCode = req.query.studentIdCode || '';
      res.render('accounts/invoices/create', {
        layout: 'layouts/main',
        title: `নতুন ফি ইনভয়েস তৈরি - ${tenant.name}`,
        classes: academicData.classes || [],
        feeHeads,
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
      const invoiceData = req.body;

      const invoice = await feeService.createInvoice(tenant, invoiceData);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({ success: true, invoice });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `ইনভয়েস সফলভাবে তৈরি হয়েছে! নম্বর: ${invoice.invoiceNumber}`,
      };

      res.redirect(`/accounts/invoices/${invoice.id}`);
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
      const invoiceId = req.params.id;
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
      const invoiceId = req.params.id;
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

module.exports = new FeeController();
