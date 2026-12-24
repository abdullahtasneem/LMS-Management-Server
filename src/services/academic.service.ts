/**
 * Academic Service
 * Coordinates dynamic academic structures (Classes/Marhalas, Sections, Subjects)
 * with Safe-Delete business rules and Teacher assignments.
 */

const _academicRepository_mod = require('../repositories/academic.repository');


const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _payrollRepository_mod = require('../repositories/payroll.repository');

const payrollRepository = _payrollRepository_mod?.default || _payrollRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class AcademicService {
  async getDashboardData(tenantId, instituteType) {
    return academicRepository.getAcademicOverview(tenantId, instituteType);
  }

  // --- Classes / Marhalas ---

  async getClasses(tenantId, instituteType) {
    return academicRepository.getClassesWithStudentCount(tenantId, instituteType);
  }

  async getClassById(tenantId, classId) {
    return academicRepository.findClassById(tenantId, classId);
  }

  async createClass(tenant, data) {
    if (!data.name && !data.nameBn) {
      throw new Error('শ্রেণির নাম প্রদান করা আবশ্যক (Name is required)');
    }
    return academicRepository.createClass(tenant.id, data);
  }

  async updateClass(tenant, classId, data) {
    return academicRepository.updateClass(tenant.id, classId, data);
  }

  async deleteClass(tenant, classId, options = {}) {
    return academicRepository.deleteClass(tenant.id, classId, options);
  }

  async archiveClass(tenant, classId) {
    return academicRepository.deleteClass(tenant.id, classId, { archive: true });
  }

  // --- Sections ---

  async getSections(tenantId, classId = null) {
    return academicRepository.getSectionsWithStudentCount(tenantId, classId);
  }

  async getSectionById(tenantId, sectionId) {
    return academicRepository.findSectionById(tenantId, sectionId);
  }

  async createSection(tenant, data) {
    if (!data.classId) {
      throw new Error('সেকশনের জন্য মূল শ্রেণি নির্বাচন করা আবশ্যক');
    }
    if (!data.name && !data.nameBn) {
      throw new Error('সেকশনের নাম প্রদান করা আবশ্যক');
    }
    return academicRepository.createSection(tenant.id, data);
  }

  async updateSection(tenant, sectionId, data) {
    return academicRepository.updateSection(tenant.id, sectionId, data);
  }

  async deleteSection(tenant, sectionId, options = {}) {
    return academicRepository.deleteSection(tenant.id, sectionId, options);
  }

  // --- Subjects & Teacher Assignment ---

  async getSubjects(tenantId, filters = {}) {
    return academicRepository.getSubjectsWithDetails(tenantId, filters);
  }

  async getSubjectById(tenantId, subjectId) {
    return academicRepository.findSubjectById(tenantId, subjectId);
  }

  async createSubject(tenant, data) {
    if (!data.name && !data.nameBn) {
      throw new Error('বিষয়ের নাম প্রদান করা আবশ্যক');
    }
    return academicRepository.createSubject(tenant.id, data);
  }

  async updateSubject(tenant, subjectId, data) {
    return academicRepository.updateSubject(tenant.id, subjectId, data);
  }

  async deleteSubject(tenant, subjectId) {
    return academicRepository.deleteSubject(tenant.id, subjectId);
  }

  // --- Available Faculty / Teachers for Assignment ---

  async getAvailableTeachers(tenant) {
    try {
      const profiles = await payrollRepository.getStaffProfiles(tenant.id);
      return profiles.map(p => ({
        id: p.id,
        name: p.staffName || p.staffNameEn,
        nameEn: p.staffNameEn || p.staffName,
        designation: p.designationBn || p.designation,
        department: p.department || 'General',
        phone: p.mobileBankingNo || p.bankAccountNo || '',
      }));
    } catch (err) {
      logger.error('Failed to retrieve available teachers for academic assignment:', err);
      return [];
    }
  }
}

export default new AcademicService();
