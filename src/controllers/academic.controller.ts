/**
 * Academic Controller
 * Handles full CRUD operations for Classes/Marhalas, Sections, and Subjects
 * with Live Student Enrollment Counts, Safe Deletion Guards, and Teacher Assignment.
 */

const _academicService_mod = require('../services/academic.service');


const academicService = _academicService_mod?.default || _academicService_mod;
const { toBanglaNumber } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class AcademicController {
  // --- Classes & Sections Page ---

  async listClasses(req, res, next) {
    try {
      const tenant = req.tenant;
      const [classes, sections, teachers] = await Promise.all([
        academicService.getClasses(tenant.id, tenant.instituteType),
        academicService.getSections(tenant.id),
        academicService.getAvailableTeachers(tenant),
      ]);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, classes, sections, teachers });
      }

      res.render('academic/classes', {
        layout: 'layouts/main',
        title: `${res.locals.__('nav.classes')} - ${tenant.name}`,
        classes,
        sections,
        teachers,
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error loading academic classes page:', error);
      next(error);
    }
  }

  async listClassesApi(req, res, next) {
    try {
      const tenant = req.tenant;
      const classes = await academicService.getClasses(tenant.id, tenant.instituteType);
      return res.json({ success: true, classes });
    } catch (error) {
      logger.error('Error fetching classes API:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async createClass(req, res, next) {
    try {
      const tenant = req.tenant;
      const newClass = await academicService.createClass(tenant, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({
          success: true,
          class: newClass,
          message: `'${newClass.nameBn || newClass.name}' শ্রেণি সফলভাবে তৈরি হয়েছে।`,
        });
      }

      req.session = req.session || {};
      req.session.flash = { type: 'success', message: `'${newClass.nameBn || newClass.name}' শ্রেণি সফলভাবে তৈরি হয়েছে।` };
      return res.redirect('/academic/classes');
    } catch (error) {
      logger.error('Error creating class:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      req.session = req.session || {};
      req.session.flash = { type: 'error', message: error.message };
      return res.redirect('/academic/classes');
    }
  }

  async updateClass(req, res, next) {
    try {
      const tenant = req.tenant;
      const classId = req.params.id;
      const updatedClass = await academicService.updateClass(tenant, classId, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          class: updatedClass,
          message: `'${updatedClass.nameBn || updatedClass.name}' তথ্য সফলভাবে আপডেট হয়েছে।`,
        });
      }

      req.session = req.session || {};
      req.session.flash = { type: 'success', message: `'${updatedClass.nameBn || updatedClass.name}' তথ্য সফলভাবে আপডেট হয়েছে।` };
      return res.redirect('/academic/classes');
    } catch (error) {
      logger.error('Error updating class:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async deleteClass(req, res, next) {
    try {
      const tenant = req.tenant;
      const classId = req.params.id;
      const force = req.query.force === 'true' || req.body?.force === true;
      const archive = req.query.archive === 'true' || req.body?.archive === true;

      const result = await academicService.deleteClass(tenant, classId, { force, archive });

      if (!result.success && result.blocked) {
        return res.status(400).json(result);
      }

      return res.json(result);
    } catch (error) {
      logger.error('Error deleting class:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async archiveClass(req, res, next) {
    try {
      const tenant = req.tenant;
      const classId = req.params.id;
      const result = await academicService.archiveClass(tenant, classId);
      return res.json(result);
    } catch (error) {
      logger.error('Error archiving class:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  // --- Sections API Endpoints ---

  async listSectionsApi(req, res, next) {
    try {
      const tenant = req.tenant;
      const classId = req.query.classId || null;
      const sections = await academicService.getSections(tenant.id, classId);
      return res.json({ success: true, sections });
    } catch (error) {
      logger.error('Error fetching sections API:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async createSection(req, res, next) {
    try {
      const tenant = req.tenant;
      const newSection = await academicService.createSection(tenant, req.body);
      return res.status(201).json({
        success: true,
        section: newSection,
        message: `'${newSection.nameBn || newSection.name}' সেকশন সফলভাবে তৈরি হয়েছে।`,
      });
    } catch (error) {
      logger.error('Error creating section:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async updateSection(req, res, next) {
    try {
      const tenant = req.tenant;
      const sectionId = req.params.id;
      const updatedSection = await academicService.updateSection(tenant, sectionId, req.body);
      return res.json({
        success: true,
        section: updatedSection,
        message: `'${updatedSection.nameBn || updatedSection.name}' সেকশন আপডেট সম্পন্ন হয়েছে।`,
      });
    } catch (error) {
      logger.error('Error updating section:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteSection(req, res, next) {
    try {
      const tenant = req.tenant;
      const sectionId = req.params.id;
      const force = req.query.force === 'true' || req.body?.force === true;

      const result = await academicService.deleteSection(tenant, sectionId, { force });

      if (!result.success && result.blocked) {
        return res.status(400).json(result);
      }

      return res.json(result);
    } catch (error) {
      logger.error('Error deleting section:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  // --- Subjects & Teacher Assignment ---

  async listSubjects(req, res, next) {
    try {
      const tenant = req.tenant;
      const { classId, department, type } = req.query;

      const [subjects, classes, teachers] = await Promise.all([
        academicService.getSubjects(tenant.id, { classId, department, type }),
        academicService.getClasses(tenant.id, tenant.instituteType),
        academicService.getAvailableTeachers(tenant),
      ]);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, subjects, classes, teachers });
      }

      res.render('academic/subjects', {
        layout: 'layouts/main',
        title: `${res.locals.__('nav.subjects')} - ${tenant.name}`,
        subjects,
        classes,
        teachers,
        filters: { classId, department, type },
        toBanglaNumber,
      });
    } catch (error) {
      logger.error('Error loading academic subjects page:', error);
      next(error);
    }
  }

  async listSubjectsApi(req, res, next) {
    try {
      const tenant = req.tenant;
      const subjects = await academicService.getSubjects(tenant.id, req.query);
      return res.json({ success: true, subjects });
    } catch (error) {
      logger.error('Error fetching subjects API:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async createSubject(req, res, next) {
    try {
      const tenant = req.tenant;
      const newSubject = await academicService.createSubject(tenant, req.body);

      return res.status(201).json({
        success: true,
        subject: newSubject,
        message: `'${newSubject.nameBn || newSubject.name}' বিষয়টি সফলভাবে যুক্ত হয়েছে।`,
      });
    } catch (error) {
      logger.error('Error creating subject:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async updateSubject(req, res, next) {
    try {
      const tenant = req.tenant;
      const subjectId = req.params.id;
      const updatedSubject = await academicService.updateSubject(tenant, subjectId, req.body);

      return res.json({
        success: true,
        subject: updatedSubject,
        message: `'${updatedSubject.nameBn || updatedSubject.name}' বিষয়টি আপডেট হয়েছে।`,
      });
    } catch (error) {
      logger.error('Error updating subject:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteSubject(req, res, next) {
    try {
      const tenant = req.tenant;
      const subjectId = req.params.id;
      const result = await academicService.deleteSubject(tenant, subjectId);
      return res.json(result);
    } catch (error) {
      logger.error('Error deleting subject:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }
}

export default new AcademicController();
