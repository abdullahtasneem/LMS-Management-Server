/**
 * Official Notice & Institutional Letterhead Config Repository
 * Manages per-tenant NoticeLetterheadConfig and published printable Notice records
 * with PostgreSQL Prisma + deterministic offline memory fallback.
 */

const crypto = require('crypto');
const { prisma } = require('../config/database');
const { toBanglaNumber } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const memoryConfigs = new Map();
const memoryNotices = [
  {
    id: 'ntc-school-001',
    tenantId: 'ten-school-001',
    title: 'বার্ষিক পরীক্ষা ২০২৬ ও শীতকালীন অবকাশ সংক্রান্ত জরুরি বিজ্ঞপ্তি',
    category: 'EXAM',
    memoNumber: 'স্মারক নং: RMSC/২০২৬/০১০১',
    publishDate: new Date('2026-12-01'),
    bodyHtml: '<p>সংশ্লিষ্ট সকল শিক্ষার্থী, অভিভাবক এবং শিক্ষকমণ্ডলীর অবগতির জন্য জানানো যাচ্ছে যে, আগামী ১০ ডিসেম্বর ২০২৬ তারিখ হতে প্রতিষ্ঠানের বার্ষিক মূল্যায়ন পরীক্ষা যথারীতি সকাল ৯:৩০ ঘটিকায় আরম্ভ হবে।</p><ul><li>পরীক্ষা শুরুর ৩০ মিনিট পূর্বে আসন গ্রহণ করতে হবে।</li><li>প্রবেশপত্র ও প্রাতিষ্ঠানিক পরিচয়পত্র (ID Card) সঙ্গে রাখা বাধ্যতামূলক।</li></ul><p>পরীক্ষা সমাপ্তির পর আগামী ২৩ ডিসেম্বর হতে ৩১ ডিসেম্বর পর্যন্ত শীতকালীন অবকাশ থাকবে।</p>',
    attachmentUrl: null,
    audiences: ['PUBLIC', 'ALL_STUDENTS', 'TEACHERS_STAFF', 'GUARDIANS'],
    classId: null,
    sectionId: null,
    verifyToken: 'NTC-RMSC-2026-0101',
    isPublished: true,
    createdAt: new Date('2026-12-01'),
    updatedAt: new Date('2026-12-01'),
  },
];

function buildDefaultConfig(tenant = {}) {
  const code = tenant.code || 'EMS';
  const yearBn = toBanglaNumber(new Date().getFullYear());
  return {
    tenantId: tenant.id || 'ten-school-001',
    headerStyle: 'CENTERED_CLASSIC',
    customBannerUrl: null,
    showInstituteLogo: true,
    showEiinReg: true,
    showAddressContact: true,
    showSubtitleMotto: true,
    showWatermarkLogo: true,
    showQrVerification: true,
    subtitleMotto: 'স্থাপিত: ২০০৫ | পাঠদানের অনুমতিপ্রাপ্ত ও সরকারি বিধি মোতাবেক পরিচালিত',
    primaryColor: tenant.primaryColor || '#1e3a8a',
    fontFamily: 'Hind Siliguri',
    memoPrefix: `স্মারক নং: ${code}/${yearBn}/`,
    nextMemoSeq: 102,
    dateFormat: 'BN',
    showPrincipalSignature: true,
    principalSignatureUrl: null,
    principalTitle: 'অধ্যক্ষ / প্রধান শিক্ষক',
    showCoSignatory: false,
    coSignatoryTitle: 'পরীক্ষা নিয়ন্ত্রক / সভাপতি',
    coSignatorySignatureUrl: null,
    footerText: `${tenant.website || 'www.rizexems.com'}  •  ইমেইল: ${tenant.email || 'info@rizexems.com'}  •  ফোন: ${tenant.phone || '01700-000000'}`,
  };
}

class NoticeRepository {
  async getLetterheadConfig(tenant) {
    const tenantId = typeof tenant === 'string' ? tenant : tenant?.id;
    if (!tenantId) return buildDefaultConfig({});

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.noticeLetterheadConfig) {
      if (!memoryConfigs.has(tenantId)) {
        memoryConfigs.set(tenantId, buildDefaultConfig(typeof tenant === 'object' ? tenant : { id: tenantId }));
      }
      return { ...memoryConfigs.get(tenantId) };
    }

    try {
      let cfg = await prisma.noticeLetterheadConfig.findUnique({ where: { tenantId } });
      if (!cfg) {
        const defaults = buildDefaultConfig(typeof tenant === 'object' ? tenant : { id: tenantId });
        cfg = await prisma.noticeLetterheadConfig.create({ data: defaults });
      }
      return cfg;
    } catch (err) {
      logger.warn(`[NoticeRepo] Fallback getLetterheadConfig: ${err.message}`);
      if (!memoryConfigs.has(tenantId)) {
        memoryConfigs.set(tenantId, buildDefaultConfig(typeof tenant === 'object' ? tenant : { id: tenantId }));
      }
      return { ...memoryConfigs.get(tenantId) };
    }
  }

  async saveLetterheadConfig(tenant, payload = {}) {
    const existing = await this.getLetterheadConfig(tenant);
    const parseBool = (val, fallback) => {
      if (val === undefined) return fallback;
      if (typeof val === 'boolean') return val;
      return val === 'true' || val === 'on' || val === '1' || val === true;
    };

    const allowedStyles = ['CENTERED_CLASSIC', 'LEFT_LOGO_SPLIT', 'CUSTOM_BANNER'];
    const headerStyle = allowedStyles.includes(payload.headerStyle) ? payload.headerStyle : existing.headerStyle;

    const merged = {
      headerStyle,
      customBannerUrl: payload.customBannerUrl !== undefined ? (payload.customBannerUrl || null) : existing.customBannerUrl,
      showInstituteLogo: parseBool(payload.showInstituteLogo, existing.showInstituteLogo),
      showEiinReg: parseBool(payload.showEiinReg, existing.showEiinReg),
      showAddressContact: parseBool(payload.showAddressContact, existing.showAddressContact),
      showSubtitleMotto: parseBool(payload.showSubtitleMotto, existing.showSubtitleMotto),
      showWatermarkLogo: parseBool(payload.showWatermarkLogo, existing.showWatermarkLogo),
      showQrVerification: parseBool(payload.showQrVerification, existing.showQrVerification),
      subtitleMotto: payload.subtitleMotto !== undefined ? payload.subtitleMotto : existing.subtitleMotto,
      primaryColor: /^#[0-9A-Fa-f]{6}$/.test(String(payload.primaryColor || '')) ? payload.primaryColor : existing.primaryColor,
      fontFamily: payload.fontFamily || existing.fontFamily,
      memoPrefix: payload.memoPrefix !== undefined ? String(payload.memoPrefix) : existing.memoPrefix,
      nextMemoSeq: payload.nextMemoSeq ? Math.max(1, parseInt(payload.nextMemoSeq, 10) || existing.nextMemoSeq) : existing.nextMemoSeq,
      dateFormat: payload.dateFormat === 'EN' ? 'EN' : 'BN',
      showPrincipalSignature: parseBool(payload.showPrincipalSignature, existing.showPrincipalSignature),
      principalSignatureUrl: payload.principalSignatureUrl !== undefined ? (payload.principalSignatureUrl || null) : existing.principalSignatureUrl,
      principalTitle: payload.principalTitle !== undefined ? payload.principalTitle : existing.principalTitle,
      showCoSignatory: parseBool(payload.showCoSignatory, existing.showCoSignatory),
      coSignatoryTitle: payload.coSignatoryTitle !== undefined ? payload.coSignatoryTitle : existing.coSignatoryTitle,
      coSignatorySignatureUrl: payload.coSignatorySignatureUrl !== undefined ? (payload.coSignatorySignatureUrl || null) : existing.coSignatorySignatureUrl,
      footerText: payload.footerText !== undefined ? payload.footerText : existing.footerText,
    };

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.noticeLetterheadConfig) {
      const saved = { ...existing, ...merged, updatedAt: new Date() };
      memoryConfigs.set(tenant.id, saved);
      return saved;
    }

    try {
      return await prisma.noticeLetterheadConfig.upsert({
        where: { tenantId: tenant.id },
        update: merged,
        create: { tenantId: tenant.id, ...merged },
      });
    } catch (err) {
      const saved = { ...existing, ...merged, updatedAt: new Date() };
      memoryConfigs.set(tenant.id, saved);
      return saved;
    }
  }

  async resetLetterheadConfig(tenant) {
    const defaults = buildDefaultConfig(tenant);
    memoryConfigs.set(tenant.id, defaults);
    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.noticeLetterheadConfig) {
      try {
        return await prisma.noticeLetterheadConfig.upsert({
          where: { tenantId: tenant.id },
          update: defaults,
          create: defaults,
        });
      } catch (err) {
        return defaults;
      }
    }
    return defaults;
  }

  async incrementMemoSequence(tenant) {
    const cfg = await this.getLetterheadConfig(tenant);
    const nextSeq = (cfg.nextMemoSeq || 1) + 1;
    await this.saveLetterheadConfig(tenant, { nextMemoSeq: nextSeq });
    return nextSeq;
  }

  async createNotice(data) {
    const id = data.id || `ntc-${crypto.randomUUID()}`;
    const record = {
      id,
      tenantId: data.tenantId,
      title: String(data.title || '').trim(),
      category: String(data.category || 'GENERAL').toUpperCase(),
      memoNumber: String(data.memoNumber || '').trim(),
      publishDate: data.publishDate ? new Date(data.publishDate) : new Date(),
      bodyHtml: String(data.bodyHtml || ''),
      attachmentUrl: data.attachmentUrl || null,
      audiences: Array.isArray(data.audiences) && data.audiences.length > 0 ? data.audiences : ['PUBLIC', 'ALL_STUDENTS'],
      classId: data.classId || null,
      sectionId: data.sectionId || null,
      verifyToken: data.verifyToken || `NTC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      isPublished: data.isPublished !== false,
      createdById: data.createdById || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notice) {
      memoryNotices.unshift(record);
      return record;
    }

    try {
      return await prisma.notice.create({ data: record });
    } catch (err) {
      logger.warn(`[NoticeRepo] Fallback createNotice: ${err.message}`);
      memoryNotices.unshift(record);
      return record;
    }
  }

  async listNotices(tenantId, filters = {}) {
    if (!tenantId) return [];

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notice) {
      let list = memoryNotices.filter((n) => n.tenantId === tenantId);
      if (filters.category) list = list.filter((n) => n.category === filters.category);
      return list.sort((a, b) => new Date(b.publishDate) - new Date(a.publishDate));
    }

    try {
      const where = { tenantId };
      if (filters.category) where.category = filters.category;
      return await prisma.notice.findMany({
        where,
        orderBy: { publishDate: 'desc' },
      });
    } catch (err) {
      return memoryNotices.filter((n) => n.tenantId === tenantId);
    }
  }

  async findById(tenantId, noticeId) {
    if (!tenantId || !noticeId) return null;
    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notice) {
      return memoryNotices.find((n) => n.id === noticeId && n.tenantId === tenantId) || null;
    }
    try {
      const found = await prisma.notice.findFirst({ where: { id: noticeId, tenantId } });
      if (found) return found;
    } catch (err) {}
    return memoryNotices.find((n) => n.id === noticeId && n.tenantId === tenantId) || null;
  }

  async findByVerifyToken(verifyToken) {
    if (!verifyToken) return null;
    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notice) {
      return memoryNotices.find((n) => n.verifyToken === verifyToken) || null;
    }
    try {
      const found = await prisma.notice.findUnique({
        where: { verifyToken },
        include: { tenant: true },
      });
      if (found) return found;
    } catch (err) {}
    return memoryNotices.find((n) => n.verifyToken === verifyToken) || null;
  }

  async deleteNotice(tenantId, noticeId) {
    const idx = memoryNotices.findIndex((n) => n.id === noticeId && n.tenantId === tenantId);
    if (idx !== -1) memoryNotices.splice(idx, 1);

    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.notice) {
      try {
        await prisma.notice.deleteMany({ where: { id: noticeId, tenantId } });
      } catch (err) {}
    }
    return true;
  }
}

export default new NoticeRepository();
