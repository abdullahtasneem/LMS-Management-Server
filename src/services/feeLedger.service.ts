/**
 * Month-Wise Auto-Due Billing & Smart POS Fee Ledger Service (Step 37)
 * Generates StudentFeeLedger entries (MONTHLY, ONE_TIME, PER_EXAM, ON_DEMAND),
 * applies StudentFeeConfig recurring discounts & Late Fine rules,
 * executes POS checkout transactions, and supports Receipt Reprint & Admin Voiding.
 */

const crypto = require('crypto');
const _feeRepository_mod = require('../repositories/fee.repository');

const feeRepository = _feeRepository_mod?.default || _feeRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _examRepository_mod = require('../repositories/exam.repository');

const examRepository = _examRepository_mod?.default || _examRepository_mod;
const _eventDispatcher_mod = require('./eventDispatcher');

const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
const { resolveStudentRecipientPhone } = require('../utils/phoneFormatter');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const MONTHS = [
  { index: 1, en: 'January', bn: 'জানুয়ারি', short: 'Jan' },
  { index: 2, en: 'February', bn: 'ফেব্রুয়ারি', short: 'Feb' },
  { index: 3, en: 'March', bn: 'মার্চ', short: 'Mar' },
  { index: 4, en: 'April', bn: 'এপ্রিল', short: 'Apr' },
  { index: 5, en: 'May', bn: 'মে', short: 'May' },
  { index: 6, en: 'June', bn: 'জুন', short: 'Jun' },
  { index: 7, en: 'July', bn: 'জুলাই', short: 'Jul' },
  { index: 8, en: 'August', bn: 'আগস্ট', short: 'Aug' },
  { index: 9, en: 'September', bn: 'সেপ্টেম্বর', short: 'Sep' },
  { index: 10, en: 'October', bn: 'অক্টোবর', short: 'Oct' },
  { index: 11, en: 'November', bn: 'নভেম্বর', short: 'Nov' },
  { index: 12, en: 'December', bn: 'ডিসেম্বর', short: 'Dec' },
];

class FeeLedgerService {
  constructor() {
    this.memoryLedgers = [];
    this.memoryPosTransactions = [];
  }

  _computeNetWithDiscount(baseAmount, config) {
    const base = Number(baseAmount || 0);
    if (!config || config.isActive === false) {
      return { baseAmount: base, discountAmount: 0, netAmount: base };
    }
    let discountAmount = 0;
    if (config.discountType === 'FULL_FREE') {
      discountAmount = base;
    } else if (config.discountType === 'PERCENTAGE') {
      discountAmount = Math.round((base * Number(config.discountValue || 0)) / 100);
    } else if (config.discountType === 'FIXED_AMOUNT') {
      discountAmount = Math.min(base, Number(config.discountValue || 0));
    } else if (config.customAmount !== null && config.customAmount !== undefined && Number(config.customAmount) >= 0) {
      discountAmount = Math.max(0, base - Number(config.customAmount));
    }
    const netAmount = Math.max(0, base - discountAmount);
    return { baseAmount: base, discountAmount, netAmount };
  }

  _computeLateFine(head, monthIndex, year, status) {
    if (status === 'PAID' || status === 'WAIVED') return 0;
    const fineAmt = Number(head?.lateFineAmount || 0);
    if (fineAmt <= 0 || !monthIndex) return 0;

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    const curDay = now.getDate();
    const afterDay = Number(head?.lateFineAfterDay || 10);

    if (year < curYear || (year === curYear && monthIndex < curMonth)) {
      return fineAmt;
    }
    if (year === curYear && monthIndex === curMonth && curDay > afterDay) {
      return fineAmt;
    }
    return 0;
  }

  /**
   * Resolves admission anchor { admissionYear, admissionMonth (1..12) }
   * Uses admissionDate (fallback to createdAt)
   */
  getAdmissionAnchor(student) {
    const raw = student?.admissionDate || student?.admission_date || student?.createdAt || student?.created_at;
    if (raw) {
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime())) {
        return { admissionYear: d.getFullYear(), admissionMonth: d.getMonth() + 1 };
      }
    }
    return { admissionYear: new Date().getFullYear(), admissionMonth: 1 };
  }

  isPreAdmissionMonth(student, monthIndex, year) {
    if (!monthIndex || !year) return false;
    const { admissionYear, admissionMonth } = this.getAdmissionAnchor(student);
    if (Number(year) < admissionYear) return true;
    if (Number(year) === admissionYear && Number(monthIndex) < admissionMonth) return true;
    return false;
  }

  /**
   * Generates missing MONTHLY, ONE_TIME, and PER_EXAM ledger entries for a single student
   */
  async generateStudentLedger(tenant, student, { startMonth = 1, year = new Date().getFullYear(), academicSessionId = null } = {}) {
    if (!student || !student.id) return { createdCount: 0, ledgers: [] };
    const tenantId = tenant.id;
    const enrollment = student.enrollments?.[0] || {};
    const classId = enrollment.classId || student.classId || null;
    const { admissionYear, admissionMonth } = this.getAdmissionAnchor(student);

    const [heads, structures, configs, exams] = await Promise.all([
      feeRepository.getFeeHeads(tenantId),
      classId ? feeRepository.getClassFeeStructures(tenantId, classId) : feeRepository.getClassFeeStructures(tenantId),
      feeRepository.getStudentFeeConfigs(tenantId, student.id),
      examRepository.getExams(tenantId),
    ]);

    let classStructures = classId ? structures.filter((s) => s.classId === classId && s.isActive !== false) : [];
    if (!classStructures.some((s) => {
      const h = heads.find((hd) => hd.id === s.feeHeadId);
      return h && (h.billingFrequency === 'MONTHLY' || h.periodicity === 'MONTHLY');
    })) {
      const fallbackTuition = structures.find((s) => s.feeHeadId === 'fh-02' && s.isActive !== false)
        || { feeHeadId: 'fh-02', classId: classId || 'default', amount: 1500, isActive: true };
      classStructures = [fallbackTuition, ...classStructures];
    }
    const created = [];

    for (const str of classStructures) {
      const head = heads.find((h) => h.id === str.feeHeadId);
      if (!head) continue;
      const freq = head.billingFrequency || (head.periodicity === 'MONTHLY' ? 'MONTHLY' : (head.periodicity === 'TERM_WISE' ? 'PER_EXAM' : 'ONE_TIME'));
      const cfg = configs.find((c) => c.feeHeadId === head.id && c.isActive !== false);

      // Optional non-mandatory heads only billed if configured for student
      if (head.isMandatory === false && !cfg) continue;

      const { baseAmount, discountAmount, netAmount } = this._computeNetWithDiscount(str.amount, cfg);

      if (freq === 'MONTHLY') {
        if (Number(year) < admissionYear) continue;
        const requestedStart = Math.max(1, Math.min(12, parseInt(startMonth, 10) || 1));
        const sMonth = Number(year) === admissionYear ? Math.max(requestedStart, admissionMonth) : requestedStart;
        for (let m = sMonth; m <= 12; m++) {
          const exists = this.memoryLedgers.some(
            (l) => l.tenantId === tenantId && l.studentId === student.id && l.feeHeadId === head.id && l.year === year && l.monthIndex === m && !l.voidedAt
          );
          if (exists) continue;
          const mObj = MONTHS[m - 1];
          const lateFine = this._computeLateFine(head, m, year, 'UNPAID');
          const row = {
            id: `led-${crypto.randomUUID().slice(0, 8)}`,
            tenantId,
            studentId: student.id,
            academicSessionId,
            feeHeadId: head.id,
            feeHeadName: head.name,
            feeHeadNameBn: head.nameBn || head.name,
            examTermId: null,
            billingFrequency: 'MONTHLY',
            monthIndex: m,
            monthName: `${mObj.en} (${mObj.bn})`,
            year,
            baseAmount,
            discountAmount,
            lateFine,
            netAmount,
            paidAmount: 0,
            dueAmount: netAmount + lateFine,
            status: netAmount === 0 ? 'WAIVED' : 'UNPAID',
            receiptNumber: null,
            voidedAt: null,
            createdAt: new Date(),
          };
          this.memoryLedgers.push(row);
          created.push(row);
        }
      } else if (freq === 'ONE_TIME') {
        const exists = this.memoryLedgers.some(
          (l) => l.tenantId === tenantId && l.studentId === student.id && l.feeHeadId === head.id && l.year === year && l.billingFrequency === 'ONE_TIME' && !l.voidedAt
        );
        if (!exists) {
          const row = {
            id: `led-${crypto.randomUUID().slice(0, 8)}`,
            tenantId,
            studentId: student.id,
            academicSessionId,
            feeHeadId: head.id,
            feeHeadName: head.name,
            feeHeadNameBn: head.nameBn || head.name,
            examTermId: null,
            billingFrequency: 'ONE_TIME',
            monthIndex: null,
            monthName: `Session ${year}`,
            year,
            baseAmount,
            discountAmount,
            lateFine: 0,
            netAmount,
            paidAmount: 0,
            dueAmount: netAmount,
            status: netAmount === 0 ? 'WAIVED' : 'UNPAID',
            receiptNumber: null,
            voidedAt: null,
            createdAt: new Date(),
          };
          this.memoryLedgers.push(row);
          created.push(row);
        }
      } else if (freq === 'PER_EXAM') {
        for (const ex of exams || []) {
          const exists = this.memoryLedgers.some(
            (l) => l.tenantId === tenantId && l.studentId === student.id && l.feeHeadId === head.id && l.examTermId === ex.id && !l.voidedAt
          );
          if (exists) continue;
          const row = {
            id: `led-${crypto.randomUUID().slice(0, 8)}`,
            tenantId,
            studentId: student.id,
            academicSessionId,
            feeHeadId: head.id,
            feeHeadName: `${head.name} — ${ex.nameEn || ex.titleEn || ex.title}`,
            feeHeadNameBn: `${head.nameBn || head.name} — ${ex.nameBn || ex.title}`,
            examTermId: ex.id,
            billingFrequency: 'PER_EXAM',
            monthIndex: null,
            monthName: ex.nameBn || ex.title,
            year,
            baseAmount,
            discountAmount,
            lateFine: 0,
            netAmount,
            paidAmount: 0,
            dueAmount: netAmount,
            status: netAmount === 0 ? 'WAIVED' : 'UNPAID',
            receiptNumber: null,
            voidedAt: null,
            createdAt: new Date(),
          };
          this.memoryLedgers.push(row);
          created.push(row);
        }
      }
    }

    return { createdCount: created.length, ledgers: created };
  }

  /**
   * 1-Click "Generate Missing Monthly Dues" Sync across all active students of a tenant
   */
  async syncAllMissingMonthlyDues(tenant, { year = new Date().getFullYear() } = {}) {
    const { students } = await studentRepository.findStudents(tenant.id, { limit: 1000, page: 1 });
    let createdCount = 0;
    for (const stu of students || []) {
      const res = await this.generateStudentLedger(tenant, stu, { startMonth: 1, year });
      createdCount += res.createdCount;
    }
    return { studentsProcessed: (students || []).length, createdCount };
  }

  /**
   * Fetches complete POS Profile (12-month Jan-Dec grid + Exam + One-Time + On-Demand heads)
   */
  async getStudentPosProfile(tenant, studentIdOrCode, { year = new Date().getFullYear() } = {}) {
    let student = await studentRepository.findByIdWithDetails(tenant.id, studentIdOrCode);
    if (!student) {
      student = await studentRepository.findByStudentIdCode(tenant.id, studentIdOrCode);
    }
    if (!student) return null;

    await this.generateStudentLedger(tenant, student, { startMonth: 1, year });

    const studentLedgers = this.memoryLedgers.filter(
      (l) => l.tenantId === tenant.id
        && l.studentId === student.id
        && l.year === year
        && !l.voidedAt
        && !(l.billingFrequency === 'MONTHLY' && Number(l.paidAmount || 0) === 0 && this.isPreAdmissionMonth(student, l.monthIndex, l.year))
    );

    const now = new Date();
    const curMonth = now.getMonth() + 1;
    const curYear = now.getFullYear();
    const { admissionYear, admissionMonth } = this.getAdmissionAnchor(student);

    const monthlyGrid = MONTHS.map((m) => {
      const preAdmission = this.isPreAdmissionMonth(student, m.index, year);
      const items = studentLedgers.filter((l) => l.billingFrequency === 'MONTHLY' && l.monthIndex === m.index);
      const baseAmount = items.reduce((s, i) => s + Number(i.baseAmount || 0), 0);
      const discountAmount = items.reduce((s, i) => s + Number(i.discountAmount || 0), 0);
      const lateFine = items.reduce((s, i) => s + Number(i.lateFine || 0), 0);
      const netAmount = items.reduce((s, i) => s + Number(i.netAmount || 0), 0);
      const paidAmount = items.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
      const dueAmount = items.reduce((s, i) => s + Number(i.dueAmount || 0), 0);

      let cardStatus = 'UPCOMING';
      if (preAdmission && paidAmount <= 0) {
        cardStatus = 'NOT_APPLICABLE';
      } else if (items.length > 0 && dueAmount <= 0 && (paidAmount > 0 || items.every((i) => i.status === 'PAID' || i.status === 'WAIVED'))) {
        cardStatus = 'PAID';
      } else if (paidAmount > 0 && dueAmount > 0) {
        cardStatus = 'PARTIAL';
      } else if (year < curYear || (year === curYear && m.index <= curMonth)) {
        cardStatus = 'DUE';
      } else {
        cardStatus = 'UPCOMING';
      }

      const receiptNumber = items.find((i) => i.receiptNumber)?.receiptNumber || null;

      return {
        monthIndex: m.index,
        monthEn: m.en,
        monthBn: m.bn,
        short: m.short,
        cardStatus,
        isNotApplicable: cardStatus === 'NOT_APPLICABLE',
        admissionMonth,
        admissionYear,
        baseAmount: cardStatus === 'NOT_APPLICABLE' ? 0 : baseAmount,
        discountAmount: cardStatus === 'NOT_APPLICABLE' ? 0 : discountAmount,
        lateFine: cardStatus === 'NOT_APPLICABLE' ? 0 : lateFine,
        netAmount: cardStatus === 'NOT_APPLICABLE' ? 0 : netAmount,
        paidAmount,
        dueAmount: cardStatus === 'NOT_APPLICABLE' ? 0 : dueAmount,
        receiptNumber,
        items: cardStatus === 'NOT_APPLICABLE' ? [] : items,
      };
    });

    const examItems = studentLedgers.filter((l) => l.billingFrequency === 'PER_EXAM');
    const oneTimeItems = studentLedgers.filter((l) => l.billingFrequency === 'ONE_TIME');
    const allHeads = await feeRepository.getFeeHeads(tenant.id);
    const onDemandHeads = allHeads.filter((h) => h.billingFrequency === 'ON_DEMAND');

    const totalDue = studentLedgers.reduce((s, i) => s + Number(i.dueAmount || 0), 0);
    const totalPaid = studentLedgers.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
    const enrollment = student.enrollments?.[0] || {};
    const guardian = student.guardians?.[0] || {};

    const months = monthlyGrid.map((m) => ({
      ...m,
      monthName: m.monthEn,
      status: m.cardStatus,
      netPayable: m.netAmount,
      ledgerIds: (m.items || []).map((i) => i.id),
    }));

    // Invoice "create" page consumes data.months[] expecting the same shape
    // as collect-pos's monthlyGrid — expose aliased fields for compatibility.
    const invoiceMonths = months.map((m) => ({
      monthIndex: m.monthIndex,
      monthBn: m.monthBn,
      monthEn: m.monthEn,
      status: m.status,          // PAID | DUE | PARTIAL | UPCOMING
      cardStatus: m.cardStatus,
      baseAmount: m.baseAmount,
      discountAmount: m.discountAmount,
      lateFine: m.lateFine,
      netAmount: m.netAmount,
      paidAmount: m.paidAmount,
      dueAmount: m.dueAmount,
      receiptNumber: m.receiptNumber,
      ledgerIds: m.ledgerIds,
    }));
    const otherFees = [...examItems, ...oneTimeItems];

    return {
      student: {
        id: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user?.fullName || student.fullName || 'Student',
        fullNameBn: student.user?.fullNameBn || student.fullNameBn || student.user?.fullName || 'শিক্ষার্থী',
        className: enrollment.academicClass?.nameBn || enrollment.classNameBn || enrollment.className || 'N/A',
        sectionName: enrollment.section?.name || enrollment.sectionName || 'A',
        rollNumber: enrollment.rollNumber || '-',
        guardianPhone: guardian.fatherPhone || guardian.phone || student.emergencyPhone || '',
        photoUrl: student.photoUrl || student.user?.avatarUrl || null,
        hasRecurringDiscount: studentLedgers.some((l) => Number(l.discountAmount || 0) > 0),
        totalRecurringDiscount: monthlyGrid.reduce((s, m) => s + Number(m.discountAmount || 0), 0),
      },
      year,
      months,
      invoiceMonths,
      monthlyGrid,
      otherFees,
      examItems,
      oneTimeItems,
      onDemandHeads,
      summary: { totalDue, totalPaid },
    };
  }

  /**
   * Executes Smart POS Checkout (Supports Partial, Advance, Late Fine Waive, Custom On-Demand items & Receipt Generation)
   */
  async collectPosPayment(tenant, actorUser, payload = {}) {
    const tenantId = tenant.id;
    const {
      studentId,
      items = [],
      paymentMethod = 'CASH',
      sendSmsWhatsapp = true,
      remarks = '',
    } = payload;

    if (!studentId) throw new Error('শিক্ষার্থী নির্বাচন করা আবশ্যক।');
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('অন্তত একটি ফি আইটেম বা মাস নির্বাচন করুন।');
    }

    const student = await studentRepository.findByIdWithDetails(tenantId, studentId);
    if (!student) throw new Error('শিক্ষার্থী খুঁজে পাওয়া যায়নি।');

    const seq = this.memoryPosTransactions.filter((t) => t.tenantId === tenantId).length + 1;
    const receiptNumber = `POS-${tenant.code || 'EMS'}-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;

    let totalPaidNow = 0;
    const settledItems = [];
    const touchedLedgerSnapshots = [];

    for (const reqItem of items) {
      if (reqItem.ledgerId) {
        const ledger = this.memoryLedgers.find(
          (l) => l.id === reqItem.ledgerId && l.tenantId === tenantId && l.studentId === studentId && !l.voidedAt
        );
        if (!ledger) continue;
        if (ledger.status === 'PAID') continue;

        touchedLedgerSnapshots.push({
          ledgerId: ledger.id,
          prevPaidAmount: ledger.paidAmount,
          prevDueAmount: ledger.dueAmount,
          prevStatus: ledger.status,
          prevLateFine: ledger.lateFine,
          prevReceiptNumber: ledger.receiptNumber,
        });

        const waiveLateFine = Boolean(reqItem.waiveLateFine);
        const effectiveLateFine = waiveLateFine ? 0 : Number(ledger.lateFine || 0);
        const maxPayable = Math.max(0, Number(ledger.netAmount) + effectiveLateFine - Number(ledger.paidAmount || 0));
        const payNow = reqItem.payingAmount !== undefined && reqItem.payingAmount !== ''
          ? Math.min(maxPayable, Math.max(0, Number(reqItem.payingAmount)))
          : maxPayable;

        if (payNow <= 0) continue;

        if (waiveLateFine) ledger.lateFine = 0;
        ledger.paidAmount = Number(ledger.paidAmount || 0) + payNow;
        ledger.dueAmount = Math.max(0, Number(ledger.netAmount) + Number(ledger.lateFine || 0) - ledger.paidAmount);
        ledger.status = ledger.dueAmount <= 0 ? 'PAID' : 'PARTIAL';
        ledger.receiptNumber = receiptNumber;
        ledger.updatedAt = new Date();

        totalPaidNow += payNow;
        settledItems.push({
          ledgerId: ledger.id,
          title: `${ledger.feeHeadNameBn} (${ledger.monthName || ledger.year})`,
          amount: payNow,
          baseAmount: ledger.baseAmount,
          discountAmount: ledger.discountAmount,
          lateFine: effectiveLateFine,
          status: ledger.status,
        });
      } else if (reqItem.customAmount && Number(reqItem.customAmount) > 0) {
        const payNow = Number(reqItem.customAmount);
        totalPaidNow += payNow;
        settledItems.push({
          ledgerId: null,
          title: reqItem.customTitle || 'অন্যান্য বিবিধ ফি (On-Demand)',
          amount: payNow,
          baseAmount: payNow,
          discountAmount: 0,
          lateFine: 0,
          status: 'PAID',
        });
      }
    }

    if (totalPaidNow <= 0 || settledItems.length === 0) {
      throw new Error('পরিশোধযোগ্য কোনো বৈধ পরিমাণ পাওয়া যায়নি।');
    }

    // Create FeeInvoice + Receipt record so existing A4/Thermal receipt views work seamlessly
    const invoice = await feeRepository.createInvoice(tenantId, tenant.code || 'EMS', {
      studentId: student.id,
      studentIdCode: student.studentIdCode,
      studentName: student.user?.fullName || student.fullName,
      studentNameBn: student.user?.fullNameBn || student.fullNameBn,
      className: student.enrollments?.[0]?.classNameBn || student.enrollments?.[0]?.className || '',
      rollNumber: student.enrollments?.[0]?.rollNumber || '',
      month: settledItems.map((i) => i.title).slice(0, 2).join(', '),
      year: new Date().getFullYear(),
      items: settledItems.map((i) => ({ title: i.title, amount: i.amount })),
      totalAmount: totalPaidNow,
      paidAmount: totalPaidNow,
      status: 'PAID',
      paymentMethod,
      notes: remarks || `POS Receipt ${receiptNumber}`,
    });
    invoice.paidAmount = totalPaidNow;
    invoice.status = 'PAID';
    invoice.paidAt = new Date();
    invoice.paymentMethod = paymentMethod;

    const tx = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      receiptNumber,
      invoiceId: invoice.id,
      studentId: student.id,
      studentIdCode: student.studentIdCode,
      studentName: student.user?.fullNameBn || student.user?.fullName || 'Student',
      amount: totalPaidNow,
      paymentMethod,
      items: settledItems,
      ledgerSnapshots: touchedLedgerSnapshots,
      collectedBy: actorUser?.fullName || 'Cashier',
      status: 'COMPLETED',
      voidedAt: null,
      voidReason: null,
      createdAt: new Date(),
    };
    this.memoryPosTransactions.unshift(tx);

    if (sendSmsWhatsapp) {
      const guardianPhone = resolveStudentRecipientPhone(student, { target: 'GUARDIAN' });
      Promise.resolve(
        eventDispatcher.dispatch('fee.payment_received', tenantId, {
          tenantId,
          studentId: student.id,
          studentName: tx.studentName,
          amount: totalPaidNow,
          receiptNumber,
          paymentMethod,
          guardianPhone,
        })
      ).catch((e) => logger.debug('POS SMS dispatch skipped:', e.message));
    }

    return { transaction: tx, invoice };
  }

  async listRecentTransactions(tenantId, { limit = 25 } = {}) {
    return this.memoryPosTransactions
      .filter((t) => t.tenantId === tenantId)
      .slice(0, limit);
  }

  async voidTransaction(tenantId, txId, actorUser, reason = 'Admin Voided') {
    const tx = this.memoryPosTransactions.find((t) => t.id === txId && t.tenantId === tenantId);
    if (!tx) throw new Error('লেনদেনটি খুঁজে পাওয়া যায়নি।');
    if (tx.status === 'VOIDED') throw new Error('এই লেনদেনটি ইতিমধ্যে বাতিল (Voided) করা হয়েছে।');

    for (const snap of tx.ledgerSnapshots || []) {
      const ledger = this.memoryLedgers.find((l) => l.id === snap.ledgerId && l.tenantId === tenantId);
      if (ledger) {
        ledger.paidAmount = snap.prevPaidAmount;
        ledger.dueAmount = snap.prevDueAmount;
        ledger.status = snap.prevStatus;
        ledger.lateFine = snap.prevLateFine;
        ledger.receiptNumber = snap.prevReceiptNumber;
        ledger.updatedAt = new Date();
      }
    }

    tx.status = 'VOIDED';
    tx.voidedAt = new Date();
    tx.voidedBy = actorUser?.fullName || 'Institute Admin';
    tx.voidReason = reason;
    logger.warn(`[POS Void] Transaction ${tx.receiptNumber} voided by ${tx.voidedBy}: ${reason}`);
    return tx;
  }

  /**
   * Retroactive Dry-Run / Apply Cleanup for Pre-Admission Unpaid Monthly Ledgers
   */
  async cleanupPreAdmissionLedgers({ tenantId = null, apply = false } = {}) {
    const { prisma } = require('../config/database');
    const summary = {
      mode: apply ? 'APPLY' : 'DRY_RUN',
      memoryScanned: 0,
      memoryMatched: 0,
      memoryRemoved: 0,
      dbScanned: 0,
      dbMatched: 0,
      dbRemoved: 0,
      samples: [],
    };

    // 1. In-memory ledgers
    const memCandidates = [];
    for (const l of this.memoryLedgers) {
      if (tenantId && l.tenantId !== tenantId) continue;
      if (l.voidedAt || l.billingFrequency !== 'MONTHLY') continue;
      if (Number(l.paidAmount || 0) > 0 || l.status === 'PAID') continue;
      summary.memoryScanned++;
      const stu = await studentRepository.findByIdWithDetails(l.tenantId, l.studentId);
      if (!stu) continue;
      if (this.isPreAdmissionMonth(stu, l.monthIndex, l.year)) {
        memCandidates.push(l);
        if (summary.samples.length < 15) {
          const anchor = this.getAdmissionAnchor(stu);
          summary.samples.push({
            source: 'memory',
            ledgerId: l.id,
            studentId: stu.id,
            studentCode: stu.studentIdCode,
            monthIndex: l.monthIndex,
            year: l.year,
            admissionMonth: anchor.admissionMonth,
            admissionYear: anchor.admissionYear,
            dueAmount: l.dueAmount,
          });
        }
      }
    }
    summary.memoryMatched = memCandidates.length;
    if (apply && memCandidates.length > 0) {
      const idsToRemove = new Set(memCandidates.map((c) => c.id));
      this.memoryLedgers = this.memoryLedgers.filter((l) => !idsToRemove.has(l.id));
      summary.memoryRemoved = memCandidates.length;
    }

    // 2. Prisma DB ledgers (when DB is enabled)
    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.studentFeeLedger) {
      try {
        const where = {
          billingFrequency: 'MONTHLY',
          paidAmount: 0,
          voidedAt: null,
          status: { in: ['UNPAID', 'WAIVED'] },
        };
        if (tenantId) where.tenantId = tenantId;

        const rows = await prisma.studentFeeLedger.findMany({
          where,
          include: { student: { select: { id: true, studentIdCode: true, admissionDate: true, createdAt: true } } },
        });
        summary.dbScanned = rows.length;
        const dbIds = [];
        for (const r of rows) {
          if (r.student && this.isPreAdmissionMonth(r.student, r.monthIndex, r.year)) {
            dbIds.push(r.id);
            if (summary.samples.length < 15) {
              const anchor = this.getAdmissionAnchor(r.student);
              summary.samples.push({
                source: 'db',
                ledgerId: r.id,
                studentId: r.student.id,
                studentCode: r.student.studentIdCode,
                monthIndex: r.monthIndex,
                year: r.year,
                admissionMonth: anchor.admissionMonth,
                admissionYear: anchor.admissionYear,
                dueAmount: Number(r.dueAmount || 0),
              });
            }
          }
        }
        summary.dbMatched = dbIds.length;
        if (apply && dbIds.length > 0) {
          const del = await prisma.studentFeeLedger.deleteMany({ where: { id: { in: dbIds } } });
          summary.dbRemoved = del.count;
        }
      } catch (err) {
        logger.warn(`[CleanupPreAdmissionLedgers] DB cleanup skipped: ${err.message}`);
      }
    }

    return summary;
  }
}

export default new FeeLedgerService();
