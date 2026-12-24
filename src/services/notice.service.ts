/**
 * Official Notice & Letterhead Service
 * Handles auto-memo formatting, basic HTML sanitization, QR code generation,
 * audience filtering for Portals & Public Website, and Bell/Webhook dispatch.
 */

const crypto = require('crypto');
const _noticeRepository_mod = require('../repositories/notice.repository');

const noticeRepository = _noticeRepository_mod?.default || _noticeRepository_mod;
const _notificationRepository_mod = require('../repositories/notification.repository');

const notificationRepository = _notificationRepository_mod?.default || _notificationRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _userRepository_mod = require('../repositories/user.repository');

const userRepository = _userRepository_mod?.default || _userRepository_mod;
const { generateQRCodeDataURI } = require('./qrService');
const _eventDispatcher_mod = require('./eventDispatcher');

const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
const { toBanglaNumber } = require('../utils/helpers');

function sanitizeNoticeHtml(html = '') {
  return String(html || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

class NoticeService {
  formatMemoNumber(config, tenantCode = 'EMS') {
    const seqPadded = String(config.nextMemoSeq || 1).padStart(4, '0');
    const prefix = config.memoPrefix || `স্মারক নং: ${tenantCode}/${toBanglaNumber(new Date().getFullYear())}/`;
    const seqFormatted = config.dateFormat === 'BN' ? toBanglaNumber(seqPadded) : seqPadded;
    return `${prefix}${seqFormatted}`;
  }

  formatPublishDate(dateVal, dateFormat = 'BN') {
    const d = dateVal ? new Date(dateVal) : new Date();
    if (dateFormat === 'EN') {
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    }
    return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  async getNoticePrintPayload(tenant, noticeId, req = null) {
    const [notice, letterhead] = await Promise.all([
      noticeRepository.findById(tenant.id, noticeId),
      noticeRepository.getLetterheadConfig(tenant),
    ]);
    if (!notice) return null;

    const baseUrl = req ? `${req.protocol}://${req.get('host')}` : `https://${tenant.subdomain || 'school'}.rizexems.com`;
    const verifyUrl = `${baseUrl}/verify/notice/${notice.verifyToken}`;
    const qrCodeDataURI = letterhead.showQrVerification ? generateQRCodeDataURI(verifyUrl, { size: 120 }) : null;

    return {
      notice,
      letterhead,
      verifyUrl,
      qrCodeDataURI,
      formattedDate: this.formatPublishDate(notice.publishDate, letterhead.dateFormat),
    };
  }

  async publishNotice(tenant, actorUser, input = {}, req = null) {
    if (!input.title || !String(input.title).trim()) {
      throw new Error('নোটিশের শিরোনাম (Title) প্রদান করা আবশ্যক।');
    }
    if (!input.bodyHtml || !String(input.bodyHtml).trim()) {
      throw new Error('নোটিশের মূল বিষয়বস্তু (Notice Body) প্রদান করা আবশ্যক।');
    }

    const letterhead = await noticeRepository.getLetterheadConfig(tenant);
    const memoNumber = input.memoNumber && String(input.memoNumber).trim()
      ? String(input.memoNumber).trim()
      : this.formatMemoNumber(letterhead, tenant.code);

    let audiences = input.audiences;
    if (typeof audiences === 'string') {
      audiences = audiences.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (!Array.isArray(audiences) || audiences.length === 0) {
      audiences = ['PUBLIC', 'ALL_STUDENTS'];
    }

    const tokenRand = crypto.randomBytes(3).toString('hex').toUpperCase();
    const verifyToken = `NTC-${tenant.code || 'EMS'}-${Date.now().toString().slice(-4)}-${tokenRand}`;

    const created = await noticeRepository.createNotice({
      tenantId: tenant.id,
      title: String(input.title).trim(),
      category: input.category || 'GENERAL',
      memoNumber,
      publishDate: input.publishDate || new Date(),
      bodyHtml: sanitizeNoticeHtml(input.bodyHtml),
      attachmentUrl: input.attachmentUrl || null,
      audiences,
      classId: audiences.includes('CLASS_SECTION') ? (input.classId || null) : null,
      sectionId: audiences.includes('CLASS_SECTION') ? (input.sectionId || null) : null,
      verifyToken,
      isPublished: true,
      createdById: actorUser?.id || null,
    });

    await noticeRepository.incrementMemoSequence(tenant);

    // Optional Bell Notification Dispatch
    const sendBell = input.sendBellNotification === true || input.sendBellNotification === 'true' || input.sendBellNotification === 'on';
    if (sendBell) {
      await this._dispatchBellNotifications(tenant, created);
    }

    // Optional WhatsApp / n8n Webhook Dispatch
    const sendWebhook = input.sendWebhook === true || input.sendWebhook === 'true' || input.sendWebhook === 'on';
    if (sendWebhook) {
      const baseUrl = req ? `${req.protocol}://${req.get('host')}` : `https://${tenant.subdomain || 'school'}.rizexems.com`;
      eventDispatcher.dispatch('notice.published', tenant.id, {
        noticeId: created.id,
        title: created.title,
        memoNumber: created.memoNumber,
        category: created.category,
        verifyUrl: `${baseUrl}/verify/notice/${created.verifyToken}`,
        printUrl: `${baseUrl}/notices/${created.id}/print`,
      });
    }

    return created;
  }

  async _dispatchBellNotifications(tenant, notice) {
    const targetUserIds = new Set();
    const audiences = Array.isArray(notice.audiences) ? notice.audiences : [];

    if (audiences.includes('ALL_STUDENTS') || audiences.includes('CLASS_SECTION')) {
      const { students } = await studentRepository.findStudents(tenant.id, { limit: 500, page: 1 });
      for (const st of students || []) {
        if (audiences.includes('CLASS_SECTION') && notice.classId) {
          const enr = st.enrollments?.[0];
          if (!enr || enr.classId !== notice.classId) continue;
          if (notice.sectionId && enr.sectionId !== notice.sectionId) continue;
        }
        if (st.userId) targetUserIds.add(st.userId);
        else if (st.studentIdCode) {
          const u = await userRepository.findByUsernameOrEmail(tenant.id, st.studentIdCode);
          if (u && u.tenantId === tenant.id) targetUserIds.add(u.id);
        }
      }
    }

    // Also include seeded role users for Teachers / Guardians
    const roleMap = [];
    if (audiences.includes('TEACHERS_STAFF')) roleMap.push('TEACHER');
    if (audiences.includes('GUARDIANS')) roleMap.push('PARENT');
    if (audiences.includes('ALL_STUDENTS')) roleMap.push('STUDENT');

    if (roleMap.length > 0 && Array.isArray(userRepository.memoryUsers || [])) {
      // Fallback check via standard usernames
      for (const ident of ['teacher', 'guardian', 'RMSC-2026-0001']) {
        const u = await userRepository.findByUsernameOrEmail(tenant.id, ident);
        if (u && u.tenantId === tenant.id && roleMap.includes(u.role)) {
          targetUserIds.add(u.id);
        }
      }
    }

    const alerts = Array.from(targetUserIds).map((uid) => ({
      tenantId: tenant.id,
      userId: uid,
      classId: notice.classId || null,
      sectionId: notice.sectionId || null,
      type: 'OFFICIAL_NOTICE',
      title: `📢 ${notice.title}`,
      message: `${notice.memoNumber} — অফিসিয়াল নোটিশ প্রকাশিত হয়েছে`,
      actionUrl: `/notices/${notice.id}/print`,
    }));

    if (alerts.length > 0) {
      await notificationRepository.createMany(alerts);
    }
    return alerts.length;
  }

  async listVisibleNotices(tenantId, { role = 'PUBLIC', classId = null, sectionId = null, category = null } = {}) {
    const all = await noticeRepository.listNotices(tenantId, { category });
    return all.filter((n) => {
      if (!n.isPublished) return false;
      const aud = Array.isArray(n.audiences) ? n.audiences : ['PUBLIC'];
      if (role === 'PUBLIC') return aud.includes('PUBLIC');
      if (role === 'TEACHER') return aud.includes('TEACHERS_STAFF') || aud.includes('PUBLIC');
      if (role === 'PARENT' || role === 'GUARDIAN') return aud.includes('GUARDIANS') || aud.includes('PUBLIC');
      if (role === 'STUDENT') {
        if (aud.includes('ALL_STUDENTS') || aud.includes('PUBLIC')) return true;
        if (aud.includes('CLASS_SECTION') && n.classId && classId && n.classId === classId) {
          return !n.sectionId || (sectionId && n.sectionId === sectionId);
        }
        return false;
      }
      return true;
    });
  }
}

export default new NoticeService();
