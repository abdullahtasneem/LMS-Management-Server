/**
 * Online Admission Campaign & Application Repository
 * Strictly scoped by tenantId, supports Postgres/Prisma and DB_DISABLED memory mode.
 */

const crypto = require('crypto');
const { prisma } = require('../config/database');

const DEFAULT_REQUIRED_DOCS = [
  { key: 'studentPhoto', labelEn: 'Student Passport Photo', labelBn: 'শিক্ষার্থীর পাসপোর্ট সাইজ ছবি', required: true, enabled: true },
  { key: 'birthCertDoc', labelEn: 'Birth Certificate', labelBn: 'জন্ম নিবন্ধন সনদ', required: true, enabled: true },
  { key: 'marksheetDoc', labelEn: 'Previous Marksheet / TC', labelBn: 'পূর্ববর্তী মার্কশিট / ছাড়পত্র (TC)', required: false, enabled: true },
  { key: 'guardianNidDoc', labelEn: 'Guardian NID Copy', labelBn: 'অভিভাবকের এনআইডি কপি', required: false, enabled: true },
];

const DEFAULT_OPEN_CLASSES = ['Play', 'Nursery', 'KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9'];

class AdmissionRepository {
  constructor() {
    this.memCampaigns = new Map();
    this.memApps = new Map();
  }

  _useDb() {
    return process.env.DB_DISABLED !== 'true' && prisma;
  }

  isCampaignCurrentlyOpen(cfg) {
    if (!cfg || !cfg.isOpen) return false;
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    if (cfg.startDate) {
      const startStr = new Date(cfg.startDate).toISOString().slice(0, 10);
      if (todayStr < startStr) return false;
    }
    if (cfg.endDate) {
      const endStr = new Date(cfg.endDate).toISOString().slice(0, 10);
      if (todayStr > endStr) return false;
    }
    return true;
  }

  async getCampaignConfig(tenantId) {
    if (this._useDb()) {
      const row = await prisma.admissionCampaignConfig.findUnique({ where: { tenantId } });
      if (row) return row;
    }
    if (!this.memCampaigns.has(tenantId)) {
      this.memCampaigns.set(tenantId, {
        id: crypto.randomUUID(),
        tenantId,
        isOpen: false,
        activeSession: '2026',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        openClassesJson: DEFAULT_OPEN_CLASSES,
        seatLimitsJson: {},
        admissionFeeAmount: 500,
        paymentInstructionsEn: 'Pay via bKash/Nagad Merchant or Campus Accounts Counter.',
        paymentInstructionsBn: 'বিকাশ/নগদ মার্চেন্ট অথবা ক্যাম্পাস হিসাব শাখায় ফি পরিশোধ করুন।',
        bannerTextEn: '2026 Academic Session Admissions Open — Apply Online!',
        bannerTextBn: '২০২৬ শিক্ষাবর্ষে ভর্তি চলছে — অনলাইনে আবেদন করুন!',
        instructionsEn: 'Please provide accurate birth certificate and guardian mobile details.',
        instructionsBn: 'সঠিক জন্ম নিবন্ধন নম্বর এবং অভিভাবকের সচল মোবাইল নম্বর প্রদান করুন।',
        requiredDocsJson: DEFAULT_REQUIRED_DOCS,
      });
    }
    return this.memCampaigns.get(tenantId);
  }

  async updateCampaignConfig(tenantId, data) {
    const existing = await this.getCampaignConfig(tenantId);
    const merged = {
      tenantId,
      isOpen: Boolean(data.isOpen),
      activeSession: data.activeSession || existing.activeSession || '2026',
      startDate: data.startDate ? new Date(data.startDate) : null,
      endDate: data.endDate ? new Date(data.endDate) : null,
      openClassesJson: Array.isArray(data.openClassesJson) ? data.openClassesJson : (existing.openClassesJson || DEFAULT_OPEN_CLASSES),
      seatLimitsJson: data.seatLimitsJson || existing.seatLimitsJson || {},
      admissionFeeAmount: Number(data.admissionFeeAmount ?? existing.admissionFeeAmount ?? 500),
      paymentInstructionsEn: data.paymentInstructionsEn ?? existing.paymentInstructionsEn,
      paymentInstructionsBn: data.paymentInstructionsBn ?? existing.paymentInstructionsBn,
      bannerTextEn: data.bannerTextEn ?? existing.bannerTextEn,
      bannerTextBn: data.bannerTextBn ?? existing.bannerTextBn,
      instructionsEn: data.instructionsEn ?? existing.instructionsEn,
      instructionsBn: data.instructionsBn ?? existing.instructionsBn,
      requiredDocsJson: Array.isArray(data.requiredDocsJson) ? data.requiredDocsJson : (existing.requiredDocsJson || DEFAULT_REQUIRED_DOCS),
    };

    if (this._useDb()) {
      return prisma.admissionCampaignConfig.upsert({
        where: { tenantId },
        create: { id: crypto.randomUUID(), ...merged },
        update: merged,
      });
    }
    const updated = { ...existing, ...merged };
    this.memCampaigns.set(tenantId, updated);
    return updated;
  }

  async checkDuplicateBirthCert(tenantId, sessionLabel, birthCertNumber) {
    const norm = String(birthCertNumber || '').trim();
    if (!norm) return null;
    if (this._useDb()) {
      return prisma.admissionApplication.findFirst({
        where: { tenantId, sessionLabel, birthCertNumber: norm, status: { not: 'REJECTED' } },
      });
    }
    return (this.memApps.get(tenantId) || []).find(
      (a) => a.sessionLabel === sessionLabel && a.birthCertNumber === norm && a.status !== 'REJECTED'
    ) || null;
  }

  async createApplication(tenantId, data) {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    const trackingId = `ADM-${year}-${rand}`;
    const rec = {
      id: crypto.randomUUID(),
      tenantId,
      trackingId,
      sessionLabel: data.sessionLabel || '2026',
      targetClass: data.targetClass,
      groupOrShift: data.groupOrShift || 'General / Day',
      fullNameEn: data.fullNameEn,
      fullNameBn: data.fullNameBn || data.fullNameEn,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
      gender: data.gender || 'MALE',
      religion: data.religion || 'Islam',
      bloodGroup: data.bloodGroup || null,
      birthCertNumber: String(data.birthCertNumber).trim(),
      previousSchool: data.previousSchool || null,
      lastExamClass: data.lastExamClass || null,
      previousRollGpa: data.previousRollGpa || null,
      fatherName: data.fatherName,
      motherName: data.motherName || null,
      guardianName: data.guardianName || data.fatherName,
      guardianPhone: data.guardianPhone,
      guardianEmail: data.guardianEmail || null,
      presentAddress: data.presentAddress || null,
      permanentAddress: data.permanentAddress || null,
      documentsJson: data.documentsJson || {},
      photoUrl: data.photoUrl || null,
      status: 'PENDING_VERIFICATION',
      statusNote: null,
      convertedStudentId: null,
      createdAt: new Date(),
    };

    if (this._useDb()) {
      return prisma.admissionApplication.create({ data: rec });
    }
    const list = this.memApps.get(tenantId) || [];
    list.unshift(rec);
    this.memApps.set(tenantId, list);
    return rec;
  }

  async listApplications(tenantId, filters = {}) {
    if (this._useDb()) {
      const where = { tenantId };
      if (filters.status && filters.status !== 'ALL') where.status = filters.status;
      return prisma.admissionApplication.findMany({ where, orderBy: { createdAt: 'desc' } });
    }
    const list = this.memApps.get(tenantId) || [];
    return (filters.status && filters.status !== 'ALL') ? list.filter((a) => a.status === filters.status) : list;
  }

  async findById(tenantId, id) {
    if (this._useDb()) return prisma.admissionApplication.findFirst({ where: { id, tenantId } });
    return (this.memApps.get(tenantId) || []).find((a) => a.id === id) || null;
  }

  async findByTrackingId(tenantId, trackingId) {
    const clean = String(trackingId || '').trim().toUpperCase();
    if (this._useDb()) return prisma.admissionApplication.findFirst({ where: { tenantId, trackingId: clean } });
    return (this.memApps.get(tenantId) || []).find((a) => a.trackingId === clean) || null;
  }

  async findByTrackingAndPhone(tenantId, trackingId, phone) {
    const cleanId = String(trackingId || '').trim().toUpperCase();
    const cleanPhone = String(phone || '').trim();
    if (!cleanId || !cleanPhone) return null;
    if (this._useDb()) {
      return prisma.admissionApplication.findFirst({
        where: { tenantId, trackingId: cleanId, guardianPhone: cleanPhone },
      });
    }
    return (this.memApps.get(tenantId) || []).find((a) => a.trackingId === cleanId && a.guardianPhone === cleanPhone) || null;
  }

  async updateStatus(tenantId, id, { status, statusNote, convertedStudentId }) {
    const data = { status };
    if (statusNote !== undefined) data.statusNote = statusNote;
    if (convertedStudentId !== undefined) data.convertedStudentId = convertedStudentId;

    if (this._useDb()) {
      await prisma.admissionApplication.updateMany({ where: { id, tenantId }, data });
      return this.findById(tenantId, id);
    }
    const app = await this.findById(tenantId, id);
    if (app) Object.assign(app, data);
    return app;
  }
}

module.exports = new AdmissionRepository();
module.exports.DEFAULT_REQUIRED_DOCS = DEFAULT_REQUIRED_DOCS;
module.exports.DEFAULT_OPEN_CLASSES = DEFAULT_OPEN_CLASSES;
