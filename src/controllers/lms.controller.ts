/**
 * Mini LMS Controller
 * Manages lecture PDFs, YouTube video lectures, and online assignments with grading.
 */

const _lmsRepository_mod = require('../repositories/lms.repository');


const lmsRepository = _lmsRepository_mod?.default || _lmsRepository_mod;
const _liveClassRepository_mod = require('../repositories/liveClass.repository');

const liveClassRepository = _liveClassRepository_mod?.default || _liveClassRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _liveClassService_mod = require('../services/liveClass.service');

const liveClassService = _liveClassService_mod?.default || _liveClassService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class LmsController {
  async index(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { type, className } = req.query;
      const materials = await lmsRepository.listMaterials(tenantId, {
        materialType: type || undefined,
        className: className || undefined,
      });

      let liveClasses = [];
      if (req.user && req.user.role === 'STUDENT') {
        const student = await liveClassService.resolveLoggedInStudent(tenantId, req.user);
        liveClasses = await liveClassService.getLiveSessionsForStudent(tenantId, student);
      } else {
        liveClasses = await liveClassRepository.listSessions(tenantId, { status: 'LIVE' });
      }

      res.render('lms/index', {
        title: 'মিনি LMS ও ডিজিটাল ক্লাসরুম',
        activeMenu: 'lms',
        materials,
        liveClasses: liveClasses || [],
        liveSessions: liveClasses || [],
        currentType: type || '',
        currentClass: className || '',
      });
    } catch (err) {
      logger.error(`Error in LmsController.index: ${err.message}`);
      next(err);
    }
  }

  async create(req, res, next) {
    try {
      res.render('lms/create', {
        title: 'নতুন কোর্স মেটেরিয়াল ও লেকচার আপলোড',
        activeMenu: 'lms',
      });
    } catch (err) {
      logger.error(`Error in LmsController.create: ${err.message}`);
      next(err);
    }
  }

  async store(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const {
        title,
        description,
        materialType,
        className,
        subjectName,
        fileUrl,
        youtubeUrl,
        dueDate,
        maxMarks,
        teacherName,
      } = req.body;

      if (!title || !className || !subjectName) {
        req.session.flash = { error: 'শিরোনাম, শ্রেণি এবং বিষয়ের নাম পূরণ করা আবশ্যক।' };
        return res.redirect('/lms/create');
      }

      // Convert YouTube watch URL to embed URL if needed
      let formattedYoutubeUrl = youtubeUrl || null;
      if (formattedYoutubeUrl) {
        if (formattedYoutubeUrl.includes('watch?v=')) {
          const videoId = formattedYoutubeUrl.split('watch?v=')[1]?.split('&')[0];
          formattedYoutubeUrl = `https://www.youtube.com/embed/${videoId}`;
        } else if (formattedYoutubeUrl.includes('youtu.be/')) {
          const videoId = formattedYoutubeUrl.split('youtu.be/')[1]?.split('?')[0];
          formattedYoutubeUrl = `https://www.youtube.com/embed/${videoId}`;
        }
      }

      const material = await lmsRepository.createMaterial(tenantId, {
        title,
        description,
        materialType: materialType || 'PDF_DOCUMENT',
        className,
        subjectName,
        fileUrl: fileUrl || null,
        youtubeUrl: formattedYoutubeUrl,
        dueDate: dueDate || null,
        maxMarks: maxMarks ? parseInt(maxMarks, 10) : 20,
        teacherName: teacherName || req.user?.fullName || 'শ্রেণি শিক্ষক',
      });

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, material });
      }

      req.session.flash = { success: 'কোর্স উপাদান সফলভাবে ক্লাসরুমে প্রকাশিত হয়েছে!' };
      res.redirect(`/lms/${material.id}`);
    } catch (err) {
      logger.error(`Error in LmsController.store: ${err.message}`);
      next(err);
    }
  }

  async show(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { id } = req.params;
      const material = await lmsRepository.findMaterialById(tenantId, id);

      if (!material) {
        req.session.flash = { error: 'মেটেরিয়াল খুঁজে পাওয়া যায়নি।' };
        return res.redirect('/lms');
      }

      res.render('lms/show', {
        title: material.title,
        activeMenu: 'lms',
        material,
      });
    } catch (err) {
      logger.error(`Error in LmsController.show: ${err.message}`);
      next(err);
    }
  }

  async submitAssignment(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { id } = req.params;
      const { studentIdCode, studentName, submissionText, attachmentUrl } = req.body;

      if (!studentIdCode) {
        req.session.flash = { error: 'শিক্ষার্থী আইডি কোড প্রদান করা আবশ্যক।' };
        return res.redirect(`/lms/${id}`);
      }

      const submission = await lmsRepository.submitAssignment(tenantId, id, {
        studentIdCode,
        studentName: studentName || 'শিক্ষার্থী',
        submissionText,
        attachmentUrl: attachmentUrl || null,
      });

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, submission });
      }

      req.session.flash = { success: 'আপনার বাড়ির কাজ / অ্যাসাইনমেন্ট সফলভাবে জমা হয়েছে!' };
      res.redirect(`/lms/${id}`);
    } catch (err) {
      logger.error(`Error in LmsController.submitAssignment: ${err.message}`);
      next(err);
    }
  }

  async gradeSubmission(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { id, submissionId } = req.params;
      const { marksObtained, teacherFeedback } = req.body;

      const graded = await lmsRepository.gradeSubmission(tenantId, submissionId, {
        marksObtained,
        teacherFeedback,
      });

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, submission: graded });
      }

      req.session.flash = { success: 'অ্যাসাইনমেন্ট মূল্যায়ন ও নম্বর সফলভাবে সংরক্ষিত হয়েছে।' };
      res.redirect(`/lms/${id}`);
    } catch (err) {
      logger.error(`Error in LmsController.gradeSubmission: ${err.message}`);
      next(err);
    }
  }
}

export default new LmsController();
