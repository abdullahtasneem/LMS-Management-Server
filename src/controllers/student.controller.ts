/**
 * Student Controller
 * Handles Student Directory, Dynamic Admission Wizard, Profile Views,
 * Digital ID Cards, Testimonials, and Public QR Verification.
 */

const _studentService_mod = require('../services/student.service');


const studentService = _studentService_mod?.default || _studentService_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _academicService_mod = require('../services/academic.service');

const academicService = _academicService_mod?.default || _academicService_mod;
const _feeService_mod = require('../services/fee.service');

const feeService = _feeService_mod?.default || _feeService_mod;
const _feeLedgerService_mod = require('../services/feeLedger.service');

const feeLedgerService = _feeLedgerService_mod?.default || _feeLedgerService_mod;
const { INSTITUTE_TYPES, INSTITUTE_METADATA } = require('../config/constants');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class StudentController {
  /**
   * List all students with search, filters, and pagination
   */
  async index(req, res, next) {
    try {
      const { search = '', classId = '', sectionId = '', status = '', page = 1, limit = 20 } = req.query;
      const tenant = req.tenant;
      if (!tenant || !tenant.id) {
        logger.error('StudentController.index: Missing req.tenant context');
        return res.status(400).render('errors/404', {
          layout: 'layouts/main',
          title: 'প্রতিষ্ঠান পাওয়া যায়নি',
          message: 'টেন্যান্ট কনটেক্সট পাওয়া যায়নি। অনুগ্রহ করে পুনরায় লগইন করুন।',
        });
      }

      let result = { students: [], total: 0, page: 1, totalPages: 1 };
      let academicData = { classes: [], sections: [], branches: [] };
      let activeCount = 0;

      try {
        const [stuRes, acadRes, countRes] = await Promise.all([
          studentService.listStudents(tenant.id, {
            search,
            classId,
            sectionId,
            status,
            page: parseInt(page, 10) || 1,
            limit: parseInt(limit, 10) || 20,
          }),
          academicService.getDashboardData(tenant.id, tenant.instituteType),
          studentRepository.countActiveStudents(tenant.id).catch(() => 0),
        ]);
        if (stuRes) result = stuRes;
        if (acadRes) academicData = acadRes;
        activeCount = Number(countRes || 0);
      } catch (queryErr) {
        console.error('[StudentController.index] Database/Service Query Error:', queryErr.stack || queryErr);
        logger.error(`StudentController.index query failed for tenant=${tenant.id}:`, queryErr);
      }

      const students = Array.isArray(result.students) ? result.students : [];
      const classes = Array.isArray(academicData.classes) ? academicData.classes : [];
      const sections = Array.isArray(academicData.sections) ? academicData.sections : [];
      const limitNum = Number(tenant.maxStudentsLimit ?? tenant.max_students_limit ?? 0);
      const quotaInfo = {
        current: activeCount,
        limit: limitNum,
        remaining: limitNum > 0 ? Math.max(0, limitNum - activeCount) : null,
      };

      if (req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'))) {
        return res.json({ success: true, ...result, students, quotaInfo });
      }

      const pagination = {
        total: result.total !== undefined ? result.total : students.length,
        page: result.page || 1,
        totalPages: result.totalPages || 1,
      };

      res.render('students/index', {
        layout: 'layouts/main',
        title: `${res.locals.__('nav.students')} - ${tenant.name || ''}`,
        tenant,
        students,
        pagination,
        classes,
        sections,
        branches: academicData.branches || [],
        filters: { search, classId, sectionId, status },
        quotaInfo,
      });
    } catch (error) {
      console.error('[StudentController.index] Unhandled Error:', error.stack || error);
      logger.error('Error listing students:', error);
      next(error);
    }
  }

  /**
   * Render dynamic admission form with conditional fields tailored to institution type
   */
  async admissionForm(req, res, next) {
    try {
      const tenant = req.tenant;
      const instituteType = req.instituteType;
      const [academicData, feeHeads, defaultStructures, activeCount] = await Promise.all([
        academicService.getDashboardData(tenant.id, instituteType),
        feeService.getFeeHeads(tenant.id),
        feeService.getClassFeeStructures(tenant.id),
        studentRepository.countActiveStudents(tenant.id).catch(() => 0),
      ]);

      const limit = Number(tenant.maxStudentsLimit !== undefined ? tenant.maxStudentsLimit : (tenant.max_students_limit !== undefined ? tenant.max_students_limit : 0));
      const studentQuota = {
        current: activeCount,
        limit,
        isQuotaFull: limit > 0 && activeCount >= limit,
        remaining: limit > 0 ? Math.max(0, limit - activeCount) : 999999,
        percentage: limit > 0 ? Math.min(100, Math.round((activeCount / limit) * 100)) : 0,
      };

      res.render('students/admission', {
        layout: 'layouts/main',
        title: `${res.locals.__('nav.admissions')} - ${tenant.name}`,
        instituteType,
        meta: INSTITUTE_METADATA[instituteType] || {},
        classes: academicData.classes || [],
        branches: academicData.branches || [],
        feeHeads: feeHeads || [],
        defaultStructures: defaultStructures || [],
        studentQuota,
      });
    } catch (error) {
      logger.error('Error rendering admission form:', error);
      next(error);
    }
  }

  /**
   * Handle student admission submission with optional custom photo upload
   */
  async submitAdmission(req, res, next) {
    try {
      const tenant = req.tenant;
      const admissionData = req.body;

      const newStudent = await studentService.admitStudent(tenant, admissionData, req.file);
      feeLedgerService.generateStudentLedger(tenant, newStudent, {
        startMonth: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
      }).catch((e) => logger.warn(`Auto-ledger on admission skipped: ${e.message}`));

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({
          success: true,
          message: 'Student admitted successfully',
          student: newStudent,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `শিক্ষার্থী সফলভাবে ভর্তি করা হয়েছে! আইডি: ${newStudent.studentIdCode}`,
      };

      res.redirect(`/students/${newStudent.id}`);
    } catch (error) {
      logger.error('Error submitting admission:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        const status = error.code === 'STUDENT_QUOTA_EXCEEDED' ? 403 : 400;
        return res.status(status).json({
          success: false,
          code: error.code || 'ADMISSION_FAILED',
          message: error.message,
        });
      }
      req.session = req.session || {};
      req.session.flash = {
        type: 'error',
        message: error.message,
      };
      res.redirect('/admin/students/admission');
    }
  }

  /**
   * Render student edit form pre-filled with existing data
   */
  async editForm(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;
      const instituteType = req.instituteType || tenant.instituteType;

      const [student, academicData, feeHeads, defaultStructures, feeConfigs] = await Promise.all([
        studentService.getStudentProfile(tenant.id, studentId),
        academicService.getDashboardData(tenant.id, instituteType),
        feeService.getFeeHeads(tenant.id),
        feeService.getClassFeeStructures(tenant.id),
        feeService.getStudentFeeConfigs(tenant.id, studentId),
      ]);

      res.render('students/edit', {
        layout: 'layouts/main',
        title: `শিক্ষার্থী তথ্য সম্পাদনা - ${student.user.fullName}`,
        student,
        tenant,
        instituteType,
        meta: INSTITUTE_METADATA[instituteType] || {},
        classes: academicData.classes || [],
        branches: academicData.branches || [],
        feeHeads: feeHeads || [],
        defaultStructures: defaultStructures || [],
        feeConfigs: feeConfigs || [],
      });
    } catch (error) {
      logger.error('Error rendering student edit form:', error);
      next(error);
    }
  }

  /**
   * Update student details & photo
   */
  async updateStudent(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;

      const updatedStudent = await studentService.updateStudent(tenant, studentId, req.body, req.file);

      if (req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'))) {
        return res.json({
          success: true,
          message: 'শিক্ষার্থীর তথ্য ও ছবি সফলভাবে আপডেট করা হয়েছে।',
          student: updatedStudent,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `শিক্ষার্থী "${updatedStudent.user.fullName}" এর তথ্য ও ছবি সফলভাবে আপডেট করা হয়েছে।`,
      };

      res.redirect(`/students/${updatedStudent.id}`);
    } catch (error) {
      logger.error('Error updating student:', error);
      if (req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'))) {
        return res.status(error.status || 400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  /**
   * Detailed Student Profile
   */
  async profile(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;

      const [student, feeHeads] = await Promise.all([
        studentService.getStudentProfile(tenant.id, studentId),
        feeService.getFeeHeads(tenant.id),
      ]);

      res.render('students/profile', {
        layout: 'layouts/main',
        title: `${student.user.fullName} - ${tenant.name}`,
        student,
        feeHeads: feeHeads || [],
        feeConfigs: student.feeConfigs || [],
        feeCalculation: student.feeCalculation || null,
        flash: req.session?.flash || null,
      });

      if (req.session?.flash) delete req.session.flash;
    } catch (error) {
      logger.error('Error loading student profile:', error);
      next(error);
    }
  }

  // --- Step 24: Student Custom Fee Overrides & Recurring Discounts Endpoints ---

  async saveFeeConfig(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;
      const { feeHeadId, discountType, amount, remarks, academicYear } = req.body;

      if (!feeHeadId) {
        throw new Error('Fee head is required');
      }

      const saved = await feeService.saveStudentFeeConfig(tenant.id, studentId, {
        feeHeadId,
        discountType: discountType || 'NONE',
        amount: Number(amount || 0),
        remarks: remarks || '',
        academicYear: academicYear || '2026',
      });

      const calculation = await feeService.calculateStudentPayable(tenant.id, studentId);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, config: saved, calculation });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'কাস্টম ফি ও ওয়েভার সফলভাবে সংরক্ষণ করা হয়েছে!',
      };

      res.redirect(`/students/${studentId}`);
    } catch (error) {
      logger.error('Error saving student fee config:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async deleteFeeConfig(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;
      const configId = req.params.configId;

      const result = await feeService.deleteStudentFeeConfig(tenant.id, configId);
      const calculation = await feeService.calculateStudentPayable(tenant.id, studentId);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: result.success, calculation });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'কাস্টম ফি কনফিগারেশন সফলভাবে বাতিল করা হয়েছে।',
      };

      res.redirect(`/students/${studentId}`);
    } catch (error) {
      logger.error('Error deleting student fee config:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async getFeeConfigsJson(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;
      const classId = req.query.classId || null;

      const [configs, calculation, feeHeads] = await Promise.all([
        feeService.getStudentFeeConfigs(tenant.id, studentId),
        feeService.calculateStudentPayable(tenant.id, studentId, classId),
        feeService.getFeeHeads(tenant.id),
      ]);

      return res.json({
        success: true,
        studentId,
        configs,
        calculation,
        feeHeads,
      });
    } catch (error) {
      logger.error('Error fetching student fee configs JSON:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Printable Digital Student ID Card (Standard ID Card standard)
   */
  async idCard(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;

      const cardData = await studentService.getIdCardData(tenant, studentId, req);

      res.render('students/id-card', {
        layout: 'layouts/print',
        title: `ID Card - ${cardData.student.fullName} (${cardData.student.studentIdCode})`,
        ...cardData,
      });
    } catch (error) {
      logger.error('Error generating student ID card:', error);
      next(error);
    }
  }

  /**
   * Printable Examination Admit Card (প্রবেশপত্র)
   */
  async admitCard(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;

      const admitData = await studentService.getAdmitCardData(tenant, studentId, req.query, req);

      res.render('students/admit-card', {
        layout: 'layouts/print',
        title: `Admit Card - ${admitData.student.fullName} (${admitData.student.studentIdCode})`,
        ...admitData,
      });
    } catch (error) {
      logger.error('Error generating admit card:', error);
      next(error);
    }
  }

  /**
   * Printable Academic Marksheet / Grade Sheet (নম্বরপত্র)
   */
  async marksheet(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;

      const marksheetData = await studentService.getMarksheetData(tenant, studentId, req.query);

      res.render('students/marksheet', {
        layout: 'layouts/print',
        title: `Marksheet - ${marksheetData.student.fullName} (${marksheetData.student.studentIdCode})`,
        ...marksheetData,
      });
    } catch (error) {
      logger.error('Error generating marksheet:', error);
      next(error);
    }
  }

  /**
   * Institutional Testimonial / Character Certificate (প্রশংসাপত্র)
   */
  async testimonial(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;
      const { gpa, conduct } = req.query;

      const testimonialData = await studentService.getTestimonialData(tenant, studentId, { gpa, conduct }, req);

      res.render('students/testimonial', {
        layout: 'layouts/print',
        title: `Testimonial - ${testimonialData.student.user.fullName}`,
        ...testimonialData,
      });
    } catch (error) {
      logger.error('Error generating testimonial:', error);
      next(error);
    }
  }

  /**
   * Public QR Verification View (for ID Cards and Testimonials)
   */
  async verify(req, res, next) {
    try {
      const tenant = req.tenant;
      const studentId = req.params.id;
      const type = req.params.type || 'student'; // 'student' or 'testimonial'

      const student = await studentService.getStudentProfile(tenant.id, studentId);
      const activeEnrollment = student.enrollments && student.enrollments[0];

      res.render('students/verify', {
        layout: false, // Standalone mobile verification card
        title: `Official Verification - ${tenant.name}`,
        tenant,
        student,
        enrollment: activeEnrollment,
        type,
        verifiedAt: new Date(),
      });
    } catch (error) {
      logger.error('Verification error:', error);
      res.status(404).render('errors/404', {
        layout: false,
        title: 'Verification Record Not Found',
        message: 'The QR code scanned does not match any authentic credential issued by this institution.',
      });
    }
  }
}

export default new StudentController();
