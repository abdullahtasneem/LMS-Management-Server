/**
 * Fee Service
 * Orchestrates student billing, class-wise invoice generations,
 * waivers, auto late fees, manual cash collections, and receipt formatting.
 */

const _feeRepository_mod = require('../repositories/fee.repository');


const feeRepository = _feeRepository_mod?.default || _feeRepository_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const { resolveStudentRecipientPhone } = require('../utils/phoneFormatter');
const _eventDispatcher_mod = require('./eventDispatcher');

const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class FeeService {
  async listInvoices(tenantId, filters = {}) {
    return feeRepository.findInvoices(tenantId, filters);
  }

  async getInvoiceDetails(tenantId, invoiceId) {
    const invoice = await feeRepository.findInvoiceById(tenantId, invoiceId);
    if (!invoice) {
      const error = new Error('Invoice not found');
      error.status = 404;
      throw error;
    }
    return invoice;
  }

  async createInvoice(tenant, invoiceData) {
    const invoice = await feeRepository.createInvoice(tenant.id, tenant.code, invoiceData);

    // Resolve guardian phone dynamically if not already on invoice
    let guardianPhone = invoice.guardianPhone;
    if (!guardianPhone && invoice.studentId) {
      try {
        const student = await studentRepository.findByIdWithDetails(tenant.id, invoice.studentId);
        guardianPhone = resolveStudentRecipientPhone(student, { target: 'GUARDIAN' });
      } catch (err) {
        logger.warn(`Could not resolve guardian phone for invoice ${invoice.id}:`, err.message);
      }
    }

    // Asynchronously dispatch fee.invoice_generated event to SMS, WhatsApp, and n8n webhooks
    eventDispatcher.dispatch('fee.invoice_generated', tenant.id, {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      studentId: invoice.studentId,
      studentName: invoice.studentNameBn || invoice.studentName,
      className: invoice.className,
      roll: invoice.rollNumber,
      totalAmount: invoice.totalAmount,
      dueDate: invoice.dueDate ? new Date(invoice.dueDate).toISOString().split('T')[0] : '',
      paymentUrl: `http://localhost:3000/payment/checkout/${invoice.id}`,
      guardianPhone: guardianPhone || null,
      month: invoice.month,
      year: invoice.year,
    });

    return invoice;
  }

  async generateClassInvoices(tenant, { classId, month, year }) {
    const m = parseInt(month, 10) || new Date().getMonth() + 1;
    const y = parseInt(year, 10) || new Date().getFullYear();
    const result = await feeRepository.generateClassMonthlyInvoices(tenant.id, tenant.code, classId, m, y);

    // Dispatch webhook for generated batch
    if (result && result.invoices && result.invoices.length > 0) {
      for (const inv of result.invoices) {
        let guardianPhone = inv.guardianPhone;
        if (!guardianPhone && inv.studentId) {
          try {
            const student = await studentRepository.findByIdWithDetails(tenant.id, inv.studentId);
            guardianPhone = resolveStudentRecipientPhone(student, { target: 'GUARDIAN' });
          } catch (err) {
            logger.warn(`Could not resolve guardian phone for batch invoice ${inv.id}:`, err.message);
          }
        }

        eventDispatcher.dispatch('fee.invoice_generated', tenant.id, {
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          studentId: inv.studentId,
          studentName: inv.studentNameBn || inv.studentName,
          className: inv.className,
          roll: inv.rollNumber,
          totalAmount: inv.totalAmount,
          dueDate: inv.dueDate ? new Date(inv.dueDate).toISOString().split('T')[0] : '',
          paymentUrl: `http://localhost:3000/payment/checkout/${inv.id}`,
          guardianPhone: guardianPhone || null,
          month: inv.month,
          year: inv.year,
        });
      }
    }

    return result;
  }

  async generateClassMonthlyInvoices(tenantId, tenantCode, classId, month, year) {
    return feeRepository.generateClassMonthlyInvoices(tenantId, tenantCode, classId, month, year);
  }

  async recordCashPayment(tenant, invoiceId, paymentData) {
    const result = await feeRepository.recordPayment(tenant.id, tenant.code, invoiceId, {
      ...paymentData,
      method: paymentData.method || 'CASH',
    });

    if (result && result.transaction) {
      let guardianPhone = result.invoice.guardianPhone;
      if (!guardianPhone && result.invoice.studentId) {
        try {
          const student = await studentRepository.findByIdWithDetails(tenant.id, result.invoice.studentId);
          guardianPhone = resolveStudentRecipientPhone(student, { target: 'GUARDIAN' });
        } catch (err) {
          logger.warn(`Could not resolve guardian phone for payment invoice ${result.invoice.id}:`, err.message);
        }
      }

      eventDispatcher.dispatch('fee.payment_received', tenant.id, {
        invoiceId: result.invoice.id,
        receiptNumber: result.transaction.receiptNumber,
        amount: result.transaction.amount,
        method: 'CASH',
        trxId: result.transaction.receiptNumber,
        receiptUrl: `http://localhost:3000/accounts/invoices/${result.invoice.id}/receipt-a4`,
        studentName: result.invoice.studentNameBn || result.invoice.studentName,
        guardianPhone: guardianPhone || null,
      });
    }

    return result;
  }

  async getReceiptData(tenant, invoiceId, receiptNumber = null, req = null) {
    return feeRepository.getReceiptData(tenant, invoiceId, receiptNumber, req);
  }

  async getFeeHeads(tenantId) {
    return feeRepository.getFeeHeads(tenantId);
  }

  // --- Step 23: Class-Level Fee Structure & Smart Bulk Propagation ---

  async getClassFeeStructures(tenantId, classId = null) {
    return feeRepository.getClassFeeStructures(tenantId, classId);
  }

  async getClassFeeStructureById(tenantId, id) {
    return feeRepository.findClassFeeStructureById(tenantId, id);
  }

  async createClassFeeStructure(tenantId, structureData) {
    return feeRepository.createClassFeeStructure(tenantId, structureData);
  }

  async updateClassFeeStructure(tenantId, id, updateData, propagationChoice = 'OPTION_A') {
    return feeRepository.updateClassFeeStructure(tenantId, id, updateData, propagationChoice);
  }

  async deleteClassFeeStructure(tenantId, id) {
    return feeRepository.deleteClassFeeStructure(tenantId, id);
  }

  async getUnpaidInvoicesCountForClass(tenantId, classId, month = null, year = null) {
    return feeRepository.getUnpaidInvoicesCountForClass(tenantId, classId, month, year);
  }

  // --- Step 24: Student Fee Overrides & Recurring Discounts ---

  async getStudentFeeConfigs(tenantId, studentId = null) {
    return feeRepository.getStudentFeeConfigs(tenantId, studentId);
  }

  async findStudentFeeConfig(tenantId, studentId, feeHeadId) {
    return feeRepository.findStudentFeeConfig(tenantId, studentId, feeHeadId);
  }

  async saveStudentFeeConfig(tenantId, studentId, configData) {
    return feeRepository.saveStudentFeeConfig(tenantId, studentId, configData);
  }

  async saveStudentFeeConfigsBulk(tenantId, studentId, configs) {
    return feeRepository.saveStudentFeeConfigsBulk(tenantId, studentId, configs);
  }

  async deleteStudentFeeConfig(tenantId, id) {
    return feeRepository.deleteStudentFeeConfig(tenantId, id);
  }

  async calculateStudentPayable(tenantId, studentId, classId = null) {
    return feeRepository.calculateStudentPayable(tenantId, studentId, classId);
  }

  async getFeeStructures(tenantId, classId = null) {
    return feeRepository.getFeeStructures(tenantId, classId);
  }

  async saveFeeStructure(tenantId, structureData) {
    return feeRepository.saveFeeStructure(tenantId, structureData);
  }

  async getStudentWaivers(tenantId, studentId = null) {
    return feeRepository.getStudentWaivers(tenantId, studentId);
  }

  async assignWaiver(tenantId, waiverData) {
    return feeRepository.assignWaiver(tenantId, waiverData);
  }
}

export default new FeeService();
