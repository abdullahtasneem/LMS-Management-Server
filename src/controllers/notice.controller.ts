/**
 * Institutional Letterhead & Official Printable Notice Controller
 */

const _noticeRepository_mod = require('../repositories/notice.repository');


const noticeRepository = _noticeRepository_mod?.default || _noticeRepository_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _noticeService_mod = require('../services/notice.service');

const noticeService = _noticeService_mod?.default || _noticeService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class NoticeController {
  /**
   * GET /admin/notices
   * Smart Notice Composer & Published Notices Directory
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const [notices, letterhead, academicData] = await Promise.all([
        noticeRepository.listNotices(tenant.id, { category: req.query.category || undefined }),
        noticeRepository.getLetterheadConfig(tenant),
        academicRepository.getDashboardData(tenant.id, tenant.instituteType),
      ]);

      const suggestedMemo = noticeService.formatMemoNumber(letterhead, tenant.code);

      res.render('admin/notices/index', {
        layout: 'layouts/main',
        title: `অফিসিয়াল নোটিশ ও লেটারহেড - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'admin-notices',
        tenant,
        notices: notices || [],
        letterhead,
        suggestedMemo,
        classes: academicData.classes || [],
        sections: academicData.sections || [],
        currentCategory: req.query.category || '',
      });
    } catch (err) {
      logger.error('Error in NoticeController.index:', err);
      next(err);
    }
  }

  /**
   * POST /admin/notices
   * Create & Publish Official Notice wrapped in Letterhead
   */
  async store(req, res, next) {
    try {
      const tenant = req.tenant;
      const notice = await noticeService.publishNotice(tenant, req.user, req.body, req);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({
          success: true,
          message: 'অফিসিয়াল নোটিশ সফলভাবে প্রকাশিত হয়েছে!',
          notice,
          printUrl: `/admin/notices/${notice.id}/print`,
          verifyUrl: `/verify/notice/${notice.verifyToken}`,
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: `নোটিশ "${notice.title}" (${notice.memoNumber}) সফলভাবে প্রকাশিত হয়েছে!`,
        };
      }

      if (req.body.openPrintAfterSave === 'true') {
        return res.redirect(`/admin/notices/${notice.id}/print`);
      }
      return res.redirect('/admin/notices');
    } catch (err) {
      logger.error('Error in NoticeController.store:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: err.message });
      }
      if (req.session) {
        req.session.flash = { type: 'error', message: err.message };
      }
      return res.redirect('/admin/notices');
    }
  }

  /**
   * POST /admin/notices/:id/delete
   */
  async destroy(req, res, next) {
    try {
      await noticeRepository.deleteNotice(req.tenant.id, req.params.id);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true });
      }
      if (req.session) {
        req.session.flash = { type: 'success', message: 'নোটিশ মুছে ফেলা হয়েছে।' };
      }
      return res.redirect('/admin/notices');
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /admin/notices/:id/print & GET /notices/:id/print
   * Renders Official A4 Print-Ready Notice wrapped in Tenant Letterhead
   */
  async printNotice(req, res, next) {
    try {
      const tenant = req.tenant;
      const payload = await noticeService.getNoticePrintPayload(tenant, req.params.id, req);
      if (!payload) {
        return res.status(404).render('errors/404', {
          layout: 'layouts/main',
          title: 'নোটিশ পাওয়া যায়নি',
          message: 'অনুরোধকৃত নোটিশটি পাওয়া যায়নি।',
        });
      }

      return res.render('admin/notices/print', {
        layout: false,
        tenant,
        notice: payload.notice,
        letterhead: payload.letterhead,
        verifyUrl: payload.verifyUrl,
        qrCodeDataURI: payload.qrCodeDataURI,
        formattedDate: payload.formattedDate,
      });
    } catch (err) {
      logger.error('Error in NoticeController.printNotice:', err);
      next(err);
    }
  }

  /**
   * GET /admin/notices/letterhead
   * Dedicated Letterhead Customizer & Live A4 Preview
   */
  async letterheadPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const letterhead = await noticeRepository.getLetterheadConfig(tenant);
      res.render('admin/notices/letterhead', {
        layout: 'layouts/main',
        title: `অফিসিয়াল লেটারহেড সেটিংস - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'admin-notices',
        tenant,
        letterhead,
      });
    } catch (err) {
      logger.error('Error in NoticeController.letterheadPage:', err);
      next(err);
    }
  }

  /**
   * POST /admin/notices/letterhead
   */
  async saveLetterhead(req, res, next) {
    try {
      const tenant = req.tenant;
      const updated = await noticeRepository.saveLetterheadConfig(tenant, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'লেটারহেড সেটিংস সফলভাবে সংরক্ষিত হয়েছে!',
          letterhead: updated,
        });
      }

      if (req.session) {
        req.session.flash = { type: 'success', message: 'অফিসিয়াল লেটারহেড সেটিংস সফলভাবে সংরক্ষিত হয়েছে!' };
      }

      if (req.body.returnTab === 'letterhead') {
        return res.redirect('/admin/documents?tab=letterhead');
      }
      return res.redirect('/admin/notices/letterhead');
    } catch (err) {
      logger.error('Error in NoticeController.saveLetterhead:', err);
      next(err);
    }
  }

  /**
   * POST /admin/notices/letterhead/reset
   */
  async resetLetterhead(req, res, next) {
    try {
      const letterhead = await noticeRepository.resetLetterheadConfig(req.tenant);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'লেটারহেড ডিফল্ট সেটিংসে রিসেট করা হয়েছে।',
          letterhead,
        });
      }
      if (req.session) {
        req.session.flash = { type: 'success', message: 'লেটারহেড ডিফল্ট সেটিংসে রিসেট করা হয়েছে।' };
      }
      return res.redirect('/admin/notices/letterhead');
    } catch (err) {
      next(err);
    }
  }
}

export default new NoticeController();
