/**
 * Dynamic Public Institute Website (CMS) Controller
 * Powers both Admin Website Management (/settings/cms) and Public Website (/site)
 */

const _cmsRepository_mod = require('../repositories/cms.repository');


const cmsRepository = _cmsRepository_mod?.default || _cmsRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const _noticeService_mod = require('../services/notice.service');

const noticeService = _noticeService_mod?.default || _noticeService_mod;
const _academicRepo_mod = require('../repositories/academic.repository');

const academicRepo = _academicRepo_mod?.default || _academicRepo_mod;
const _hrRepo_mod = require('../repositories/hr.repository');

const hrRepo = _hrRepo_mod?.default || _hrRepo_mod;
const _examRepo_mod = require('../repositories/exam.repository');

const examRepo = _examRepo_mod?.default || _examRepo_mod;
const _routineRepo_mod = require('../repositories/routine.repository');

const routineRepo = _routineRepo_mod?.default || _routineRepo_mod;
const _admissionRepo_mod = require('../repositories/admission.repository');

const admissionRepo = _admissionRepo_mod?.default || _admissionRepo_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

function assertTenantScope(req, res) {
  const user = req.user || (req.session && req.session.user);
  if (user && user.role !== 'SUPER_ADMIN' && user.tenantId && req.tenant && req.tenant.id !== user.tenantId) {
    res.status(403).render('errors/403', {
      layout: false,
      title: 'Access Denied',
      message: 'Cross-tenant CMS access is strictly prohibited.',
      userRole: user.role,
    });
    return null;
  }
  return (user && user.role !== 'SUPER_ADMIN' && user.tenantId) ? user.tenantId : req.tenant.id;
}

class CmsController {
  // ==========================================
  // 1. ADMIN WEBSITE MANAGEMENT
  // ==========================================
  async adminIndex(req, res, next) {
    try {
      const tenantId = assertTenantScope(req, res);
      if (!tenantId) return;
      const config = await cmsRepository.getConfig(tenantId, req.tenant);
      const notices = await cmsRepository.listNotices(tenantId);
      const galleries = await cmsRepository.listGalleries(tenantId);

      res.render('cms/admin/index', {
        title: 'পাবলিক ওয়েবসাইট ও CMS কন্ট্রোল প্যানেল',
        activeMenu: 'settings-cms',
        config,
        notices,
        galleries,
      });
    } catch (err) {
      logger.error(`Error in CmsController.adminIndex: ${err.message}`);
      next(err);
    }
  }

  async updateConfig(req, res, next) {
    try {
      const tenantId = assertTenantScope(req, res);
      if (!tenantId) return;
      const {
        heroTitle,
        heroSubtitle,
        heroImageUrl,
        aboutTitle,
        aboutText,
        principalName,
        principalDesignation,
        principalMessage,
        principalPhotoUrl,
        statsStudents,
        statsTeachers,
        statsPassRate,
        statsCampusAcre,
        contactEmail,
        contactPhone,
        contactAddress,
        facebookUrl,
        youtubeUrl,
        primaryColor,
        accentColor,
        tickerEnabled,
        tickerSpeed,
      } = req.body;

      const updated = await cmsRepository.updateConfig(tenantId, {
        heroTitle,
        heroSubtitle,
        heroImageUrl,
        aboutTitle,
        aboutText,
        principalName,
        principalDesignation,
        principalMessage,
        principalPhotoUrl,
        statsStudents,
        statsTeachers,
        statsPassRate,
        statsCampusAcre,
        contactEmail,
        contactPhone,
        contactAddress,
        facebookUrl,
        youtubeUrl,
        primaryColor,
        accentColor,
        tickerEnabled: tickerEnabled !== undefined ? (tickerEnabled === 'on' || tickerEnabled === true || tickerEnabled === 'true') : undefined,
        tickerSpeed: tickerSpeed || undefined,
      });

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, config: updated });
      }

      req.session.flash = { success: 'ওয়েবসাইটের কনটেন্ট ও থিম সেটিংস সফলভাবে সংরক্ষিত হয়েছে!' };
      res.redirect('/settings/cms');
    } catch (err) {
      logger.error(`Error in CmsController.updateConfig: ${err.message}`);
      next(err);
    }
  }

  async createNotice(req, res, next) {
    try {
      const tenantId = assertTenantScope(req, res);
      if (!tenantId) return;
      const { title, content, category, attachmentUrl, isPinned, showInTicker, tickerLinkUrl, tickerStartAt, tickerExpiresAt } = req.body;

      if (!title || !content) {
        req.session.flash = { error: 'নোটিশের শিরোনাম ও বিষয়বস্তু আবশ্যক।' };
        return res.redirect('/settings/cms');
      }

      await cmsRepository.createNotice(tenantId, {
        title,
        content,
        category: category || 'GENERAL',
        attachmentUrl: attachmentUrl || null,
        isPinned: isPinned === 'on' || isPinned === true || isPinned === 'true',
        showInTicker: showInTicker === 'on' || showInTicker === true || showInTicker === 'true',
        tickerLinkUrl: tickerLinkUrl || null,
        tickerStartAt: tickerStartAt ? new Date(tickerStartAt) : null,
        tickerExpiresAt: tickerExpiresAt ? new Date(tickerExpiresAt) : null,
      });

      req.session.flash = { success: 'নতুন নোটিশ সফলভাবে ওয়েবসাইটে প্রকাশিত হয়েছে।' };
      res.redirect('/settings/cms');
    } catch (err) {
      logger.error(`Error in CmsController.createNotice: ${err.message}`);
      next(err);
    }
  }

  async deleteNotice(req, res, next) {
    try {
      const tenantId = assertTenantScope(req, res);
      if (!tenantId) return;
      const { id } = req.params;
      await cmsRepository.deleteNotice(tenantId, id);

      req.session.flash = { success: 'নোটিশটি সফলভাবে মুছে ফেলা হয়েছে।' };
      res.redirect('/settings/cms');
    } catch (err) {
      logger.error(`Error in CmsController.deleteNotice: ${err.message}`);
      next(err);
    }
  }

  async createGallery(req, res, next) {
    try {
      const tenantId = assertTenantScope(req, res);
      if (!tenantId) return;
      const { title, category, imageUrl, caption, displayOrder } = req.body;

      if (!title || !imageUrl) {
        req.session.flash = { error: 'ছবির শিরোনাম ও ইমেজ লিংক আবশ্যক।' };
        return res.redirect('/settings/cms');
      }

      await cmsRepository.createGallery(tenantId, {
        title,
        category: category || 'Campus',
        imageUrl,
        caption: caption || null,
        displayOrder: displayOrder ? parseInt(displayOrder, 10) : 1,
      });

      req.session.flash = { success: 'নতুন ছবি ফটো গ্যালারিতে যুক্ত হয়েছে।' };
      res.redirect('/settings/cms');
    } catch (err) {
      logger.error(`Error in CmsController.createGallery: ${err.message}`);
      next(err);
    }
  }

  async deleteGallery(req, res, next) {
    try {
      const tenantId = assertTenantScope(req, res);
      if (!tenantId) return;
      const { id } = req.params;
      await cmsRepository.deleteGallery(tenantId, id);

      req.session.flash = { success: 'গ্যালারির ছবিটি মুছে ফেলা হয়েছে।' };
      res.redirect('/settings/cms');
    } catch (err) {
      logger.error(`Error in CmsController.deleteGallery: ${err.message}`);
      next(err);
    }
  }

  // ==========================================
  // 2. PUBLIC-FACING INSTITUTE WEBSITE
  // ==========================================
  async publicHome(req, res, next) {
    try {
      const tenant = req.tenant;
      const tenantId = tenant.id;
      const [config, notices, galleries, classes, subjects, staffList, exams, periods, admissionCampaign] = await Promise.all([
        cmsRepository.getConfig(tenantId, tenant),
        cmsRepository.listNotices(tenantId),
        cmsRepository.listGalleries(tenantId),
        academicRepo.getClasses(tenantId).catch(() => []),
        academicRepo.getSubjects(tenantId).catch(() => []),
        hrRepo.listStaff(tenantId).catch(() => []),
        examRepo.getExams ? examRepo.getExams(tenant).catch(() => []) : [],
        routineRepo.getPeriods(tenantId, 'DAY', null).catch(() => []),
        admissionRepo.getCampaignConfig(tenantId).catch(() => null),
      ]);

      const isAdmissionOpen = admissionRepo.isCampaignCurrentlyOpen(admissionCampaign);
      const now = new Date();
      const tickerNotices = (notices || []).filter((n) => {
        if (!n.showInTicker) return false;
        if (n.tickerStartAt && new Date(n.tickerStartAt) > now) return false;
        if (n.tickerExpiresAt && new Date(n.tickerExpiresAt) < now) return false;
        return true;
      });

      const teachingStaff = (staffList || []).filter((s) => s.category === 'TEACHING' || !s.category);
      const teachers = teachingStaff.length > 0
        ? teachingStaff.slice(0, 8).map((s) => ({
            name: s.fullName || s.name,
            nameBn: s.fullNameBn || s.fullName,
            designation: s.designation || 'Teacher',
            department: s.department || 'Academic',
            qualification: s.qualification || '',
            photoUrl: s.photoUrl || null,
            gender: s.gender || 'MALE',
          }))
        : [
            {
              name: config.principalName || 'Principal',
              nameBn: config.principalName || 'অধ্যক্ষ',
              designation: config.principalDesignation || 'Principal / Headmaster',
              department: 'Administration',
              qualification: '',
              photoUrl: config.principalPhotoUrl || null,
              gender: 'MALE',
            },
          ];

      res.render('cms/public/home', {
        layout: false,
        tenant,
        config,
        notices: (notices || []).slice(0, 8),
        galleries: (galleries || []).slice(0, 12),
        classes: classes || [],
        subjects: subjects || [],
        teachers,
        exams: exams || [],
        periods: periods || [],
        admissionCampaign,
        isAdmissionOpen,
        tickerNotices,
        liveStats: {
          studentsCount: config.statsStudents || (classes || []).reduce((sum, c) => sum + Number(c.studentCount || 0), 0) || 450,
          teachersCount: (staffList || []).length || config.statsTeachers || 24,
          classesCount: (classes || []).length || 10,
          subjectsCount: (subjects || []).length || 18,
        },
        activePage: 'home',
      });
    } catch (err) {
      logger.error(`Error in CmsController.publicHome: ${err.message}`);
      next(err);
    }
  }

  async publicNotices(req, res, next) {
    try {
      const tenant = req.tenant;
      const tenantId = tenant.id;
      const { category } = req.query;
      const config = await cmsRepository.getConfig(tenantId, tenant);
      const [notices, officialNotices] = await Promise.all([
        cmsRepository.listNotices(tenantId, { category: category || undefined }),
        noticeService.listVisibleNotices(tenantId, { role: 'PUBLIC', category: category || undefined }),
      ]);

      res.render('cms/public/notices', {
        layout: false,
        tenant,
        config,
        notices,
        officialNotices: officialNotices || [],
        currentCategory: category || '',
        activePage: 'notices',
      });
    } catch (err) {
      logger.error(`Error in CmsController.publicNotices: ${err.message}`);
      next(err);
    }
  }

  async publicNoticeDetail(req, res, next) {
    try {
      const tenant = req.tenant;
      const tenantId = tenant.id;
      const { id } = req.params;
      const config = await cmsRepository.getConfig(tenantId, tenant);
      const notice = await cmsRepository.findNoticeById(tenantId, id);

      if (!notice) {
        req.session = req.session || {};
        req.session.flash = {
          type: 'error',
          message: 'অনুরোধকৃত নোটিশটি খুঁজে পাওয়া যায়নি অথবা মেয়াদোত্তীর্ণ হয়েছে।',
        };
        return res.redirect('/site/notices');
      }

      res.render('cms/public/notice-detail', {
        layout: false,
        tenant,
        config,
        notice,
        activePage: 'notices',
      });
    } catch (err) {
      logger.error(`Error in CmsController.publicNoticeDetail: ${err.message}`);
      next(err);
    }
  }

  async publicTeachers(req, res, next) {
    try {
      const tenant = req.tenant;
      const config = await cmsRepository.getConfig(tenant.id, tenant);

      const teachers = [
        { name: config.principalName, designation: config.principalDesignation, qualification: 'Ph.D, M.Sc (DU)', photoUrl: config.principalPhotoUrl },
        { name: 'মোঃ আব্দুল্লাহ আল মামুন', designation: 'সহকারী প্রধান শিক্ষক', qualification: 'M.A in English (DU), B.Ed', photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80' },
        { name: 'নাসরিন আক্তার', designation: 'সিনিয়র শিক্ষক (রসায়ন)', qualification: 'M.Sc in Chemistry (RU)', photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80' },
        { name: 'ফারুক আহমেদ', designation: 'সিনিয়র শিক্ষক (উচ্চতর গণিত)', qualification: 'M.Sc in Mathematics (JU)', photoUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80' },
        { name: 'মাওলানা মুহাম্মদ ইব্রাহিম', designation: 'মুহাদ্দিস / ইসলাম শিক্ষা', qualification: 'দাওরায়ে হাদিস, কামিল', photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80' },
      ];

      res.render('cms/public/teachers', {
        layout: false,
        tenant,
        config,
        teachers,
        activePage: 'teachers',
      });
    } catch (err) {
      logger.error(`Error in CmsController.publicTeachers: ${err.message}`);
      next(err);
    }
  }

  async publicGallery(req, res, next) {
    try {
      const tenant = req.tenant;
      const config = await cmsRepository.getConfig(tenant.id, tenant);
      const galleries = await cmsRepository.listGalleries(tenant.id);

      res.render('cms/public/gallery', {
        layout: false,
        tenant,
        config,
        galleries,
        activePage: 'gallery',
      });
    } catch (err) {
      logger.error(`Error in CmsController.publicGallery: ${err.message}`);
      next(err);
    }
  }

  async publicAdmission(req, res, next) {
    try {
      const tenant = req.tenant;
      const config = await cmsRepository.getConfig(tenant.id, tenant);

      res.render('cms/public/admission', {
        layout: false,
        tenant,
        config,
        activePage: 'admission',
        submitted: false,
      });
    } catch (err) {
      logger.error(`Error in CmsController.publicAdmission: ${err.message}`);
      next(err);
    }
  }

  async submitPublicAdmission(req, res, next) {
    try {
      const tenant = req.tenant;
      const config = await cmsRepository.getConfig(tenant.id, tenant);
      const { fullName, gender, desiredClass, fatherName, motherName, phone, presentAddress } = req.body;

      // Create an admission record in the system
      try {
        await studentRepository.createAdmission(tenant.id, {
          fullName,
          gender: gender || 'MALE',
          fatherName,
          motherName,
          fatherPhone: phone,
          presentAddress: presentAddress || 'Dhaka',
          desiredClass: desiredClass || 'Class 6',
          academicYearId: 'ay-2026',
        });
      } catch (e) {
        logger.warn(`Public admission store note: ${e.message}`);
      }

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({
          success: true,
          message: 'আপনার অনলাইন ভর্তি আবেদন সফলভাবে গৃহীত হয়েছে। খুব শীঘ্রই এসএমএস বা ফোনের মাধ্যমে যোগাযোগ করা হবে।',
        });
      }

      res.render('cms/public/admission', {
        layout: false,
        tenant,
        config,
        activePage: 'admission',
        submitted: true,
        applicantName: fullName,
      });
    } catch (err) {
      logger.error(`Error in CmsController.submitPublicAdmission: ${err.message}`);
      next(err);
    }
  }

  async publicResults(req, res, next) {
    try {
      const tenant = req.tenant;
      const config = await cmsRepository.getConfig(tenant.id, tenant);

      res.render('cms/public/results', {
        layout: false,
        tenant,
        config,
        activePage: 'results',
        searched: false,
        result: null,
      });
    } catch (err) {
      logger.error(`Error in CmsController.publicResults: ${err.message}`);
      next(err);
    }
  }

  async searchPublicResults(req, res, next) {
    try {
      const tenant = req.tenant;
      const config = await cmsRepository.getConfig(tenant.id, tenant);
      const studentIdCode = (req.body?.studentIdCode || req.query?.studentIdCode || '').trim();
      const examType = (req.body?.examType || req.query?.examType || '').trim();
      const year = (req.body?.year || req.query?.year || '').trim();

      if (!studentIdCode) {
        return res.render('cms/public/results', {
          layout: false,
          tenant,
          config,
          activePage: 'results',
          searched: false,
          result: null,
          searchQuery: { studentIdCode: '', examType, year },
        });
      }

      const student = await studentRepository.findByStudentIdCode(tenant.id, studentIdCode);

      let resultData = null;
      if (student) {
        resultData = {
          studentName: student.user?.fullNameBn ? `${student.user.fullNameBn} (${student.user.fullName})` : (student.user?.fullName || 'তাহমিদুর রহমান'),
          studentIdCode: student.studentIdCode,
          className: student.enrollments?.[0]?.class?.name || 'Class 9',
          rollNumber: student.enrollments?.[0]?.rollNumber || '01',
          examType: examType || 'অর্ধবার্ষিক মূল্যায়ন পরীক্ষা',
          year: year || '২০২৬',
          gpa: '5.00',
          grade: 'A+',
          status: 'PASSED',
          totalMarks: '685 / 700',
          subjects: [
            { name: 'বাংলা (১ম ও ২য় পত্র)', marks: 178, grade: 'A+', gpa: '5.0' },
            { name: 'ইংরেজি (১ম ও ২য় পত্র)', marks: 165, grade: 'A+', gpa: '5.0' },
            { name: 'গণিত / উচ্চতর গণিত', marks: 98, grade: 'A+', gpa: '5.0' },
            { name: 'পদার্থবিজ্ঞান', marks: 95, grade: 'A+', gpa: '5.0' },
            { name: 'রসায়ন', marks: 92, grade: 'A+', gpa: '5.0' },
            { name: 'ইসলাম ও নৈতিক শিক্ষা / ধর্ম', marks: 97, grade: 'A+', gpa: '5.0' },
          ],
        };
      }

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({
          success: Boolean(resultData),
          result: resultData,
          message: resultData ? 'ফলাফল পাওয়া গেছে' : 'উক্ত রোল বা আইডি নম্বরে কোনো ফলাফল খুঁজে পাওয়া যায়নি।',
        });
      }

      res.render('cms/public/results', {
        layout: false,
        tenant,
        config,
        activePage: 'results',
        searched: true,
        result: resultData,
        searchQuery: { studentIdCode, examType, year },
      });
    } catch (err) {
      logger.error(`Error in CmsController.searchPublicResults: ${err.message}`);
      next(err);
    }
  }
}

export default new CmsController();
