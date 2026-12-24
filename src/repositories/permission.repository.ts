/**
 * Permission Repository
 * Granular Role Permission Matrix & Dynamic Feature Access Control
 * Enforces strict role boundaries and tenant-scoped permission customizability.
 */

import BaseRepository from './base.repository';
const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Complete Permission Definitions grouped by Functional Module
const PERMISSION_MODULES = [
  {
    moduleKey: 'students',
    moduleNameBn: 'শিক্ষার্থী ব্যবস্থাপনা (Students)',
    moduleNameEn: 'Student Management',
    icon: 'academic-cap',
    permissions: [
      { key: 'students.view', labelBn: 'শিক্ষার্থী তালিকা ও প্রোফাইল দেখা', labelEn: 'View Student List & Profiles' },
      { key: 'students.create', labelBn: 'নতুন শিক্ষার্থী ভর্তি / নিবন্ধন', labelEn: 'Admit New Student' },
      { key: 'students.edit', labelBn: 'শিক্ষার্থীর তথ্য পরিবর্তন / এডিট', labelEn: 'Edit Student Details' },
      { key: 'students.delete', labelBn: 'শিক্ষার্থী মুছে ফেলা / আর্কাইভ', labelEn: 'Delete or Archive Student' },
    ],
  },
  {
    moduleKey: 'attendance',
    moduleNameBn: 'দৈনিক হাজিরা (Attendance)',
    moduleNameEn: 'Daily Attendance',
    icon: 'calendar',
    permissions: [
      { key: 'attendance.view', labelBn: 'হাজিরা রিপোর্ট ও পরিসংখ্যান দেখা', labelEn: 'View Attendance Records' },
      { key: 'attendance.mark', labelBn: 'দৈনিক হাজিরা ইনপুট / আপডেট', labelEn: 'Mark & Submit Attendance' },
    ],
  },
  {
    moduleKey: 'academic',
    moduleNameBn: 'একাডেমিক সেটআপ (Academic)',
    moduleNameEn: 'Academic Structure',
    icon: 'book-open',
    permissions: [
      { key: 'academic.view', labelBn: 'শ্রেণি, শাখা ও বিষয় তালিকা দেখা', labelEn: 'View Classes, Sections & Subjects' },
      { key: 'academic.manage', labelBn: 'শ্রেণি, শাখা, বিভাগ ও রুটিন তৈরি/সম্পাদনা', labelEn: 'Manage Classes, Sections & Routines' },
    ],
  },
  {
    moduleKey: 'exams',
    moduleNameBn: 'পরীক্ষা ও ফলাফল (Examinations)',
    moduleNameEn: 'Exams & Result Processing',
    icon: 'clipboard-document-check',
    permissions: [
      { key: 'exams.view', labelBn: 'পরীক্ষার সময়সূচি ও ফলাফল দেখা', labelEn: 'View Exam Routines & Results' },
      { key: 'exams.marks_entry', labelBn: 'বিষয়ের নম্বর এন্ট্রি ও মূল্যায়ন', labelEn: 'Input Subject Marks & Grading' },
      { key: 'exams.manage', labelBn: 'পরীক্ষা তৈরি, এডমিট কার্ড ও ট্যাবুলেশন শিট', labelEn: 'Manage Exams, Routines & Broad Sheets' },
    ],
  },
  {
    moduleKey: 'fees',
    moduleNameBn: 'ফি আদায় ও ইনভয়েস (Fees & Billing)',
    moduleNameEn: 'Fee Collection & Invoicing',
    icon: 'banknotes',
    permissions: [
      { key: 'fees.view', labelBn: 'ফি স্ট্রাকচার ও বকেয়া তালিকা দেখা', labelEn: 'View Fee Structure & Dues' },
      { key: 'fees.collect', labelBn: 'ফি আদায় গ্রহণ ও মানি রিসিট প্রিন্ট', labelEn: 'Collect Student Fees & Print Receipts' },
      { key: 'fees.manage', labelBn: 'ফি রেট নির্ধারণ ও ওয়েভার/মওকুফ প্রদান', labelEn: 'Manage Fee Rates & Waivers' },
    ],
  },
  {
    moduleKey: 'accounts',
    moduleNameBn: 'প্রাতিষ্ঠানিক হিসাব (Accounts & Ledger)',
    moduleNameEn: 'Institutional Accounts & Expenses',
    icon: 'scale',
    permissions: [
      { key: 'accounts.view', labelBn: 'দৈনিক আয়-ব্যয় খতিয়ান ও হিসাব দেখা', labelEn: 'View Expenses & Financial Reports' },
      { key: 'accounts.manage', labelBn: 'ভাউচার এন্ট্রি, খরচ অনুমোদন ও ব্যালেন্স শিট', labelEn: 'Add Expense Vouchers & Balance Sheet' },
      { key: 'accounts.manage_categories', labelBn: 'কাস্টম খরচের খাত তৈরি/সম্পাদনা/মুছা', labelEn: 'Manage Custom Expense Heads' },
      { key: 'expenses.create', labelBn: 'নতুন খরচ ও পেমেন্ট ভাউচার এন্ট্রি', labelEn: 'Create Expense Vouchers' },
      { key: 'expenses.delete', labelBn: 'খরচের ভাউচার বাতিল / মুছে ফেলা', labelEn: 'Delete Expense Vouchers' },
    ],
  },
  {
    moduleKey: 'payroll',
    moduleNameBn: 'স্টাফ বেতন ও পেরোল (Staff Payroll)',
    moduleNameEn: 'Staff Salary & Payroll',
    icon: 'currency-dollar',
    permissions: [
      { key: 'payroll.view', labelBn: 'বেতন কাঠামো ও স্টাফ পে-স্লিপ দেখা', labelEn: 'View Staff Salary & Payslips' },
      { key: 'payroll.manage', labelBn: 'মাসিক বেতন জেনারেট ও সরাসরি বিতরণ', labelEn: 'Generate & Disburse Monthly Payroll' },
    ],
  },
  {
    moduleKey: 'hr',
    moduleNameBn: 'এইচআর ও শিক্ষক-স্টাফ ব্যবস্থাপনা (HR & Staff)',
    moduleNameEn: 'HR & Staff Management',
    icon: 'user-group',
    permissions: [
      { key: 'hr.view', labelBn: 'শিক্ষক-কর্মচারী তালিকা ও প্রোফাইল দেখা', labelEn: 'View Staff Directory & Profiles' },
      { key: 'hr.manage', labelBn: 'স্টাফ নিবন্ধন, লিভ ও সফটওয়্যার এক্সেস নিয়ন্ত্রণ', labelEn: 'Manage Staff, Leaves & On-Demand Login' },
    ],
  },
  {
    moduleKey: 'communication',
    moduleNameBn: 'মেসেজিং ও অটোমেশন (Communication)',
    moduleNameEn: 'SMS & WhatsApp Automation',
    icon: 'chat-bubble-bottom-center-text',
    permissions: [
      { key: 'communication.view', labelBn: 'এসএমএস ও নোটিফিকেশন হিস্ট্রি দেখা', labelEn: 'View Communication Delivery Logs' },
      { key: 'communication.send', labelBn: 'বাল্ক এসএমএস ও হোয়াটসঅ্যাপ বার্তা পাঠানো', labelEn: 'Broadcast SMS & WhatsApp Messages' },
      { key: 'sms.manage', labelBn: 'এসএমএস, হোয়াটসঅ্যাপ ও গেটওয়ে কনফিগ পরিচালনা', labelEn: 'Manage SMS, WhatsApp & Gateway Config' },
    ],
  },
  {
    moduleKey: 'lms',
    moduleNameBn: 'মিনি LMS ও ক্লাসরুম (E-Learning)',
    moduleNameEn: 'LMS & Digital Classroom',
    icon: 'computer-desktop',
    permissions: [
      { key: 'lms.view', labelBn: 'ডিজিটাল ক্লাসরুম কনটেন্ট ও লেকচার দেখা', labelEn: 'View LMS Materials & Lessons' },
      { key: 'lms.manage', labelBn: 'লেকচার শিট, ভিডিও ও অ্যাসাইনমেন্ট আপলোড', labelEn: 'Upload Course Materials & Homework' },
    ],
  },
  {
    moduleKey: 'settings',
    moduleNameBn: 'সিস্টেম ও কনফিগারেশন (Settings)',
    moduleNameEn: 'Institute Administration & Settings',
    icon: 'cog-6-tooth',
    permissions: [
      { key: 'settings.view', labelBn: 'প্রতিষ্ঠান প্রোফাইল ও প্রিন্ট সেটিংস দেখা', labelEn: 'View Institute Settings & Profiles' },
      { key: 'settings.manage', labelBn: 'ডকুমেন্ট, রসিদ, রোল পারমিশন ও কনফিগ পরিবর্তন', labelEn: 'Manage Document, Receipt & Role Access Matrix' },
      { key: 'system.manage', labelBn: 'সিস্টেম ও কন্ট্রোল সেন্টার সেটিংস পরিচালনা', labelEn: 'Manage System & Control Center Settings' },
    ],
  },
  {
    moduleKey: 'public_website',
    moduleNameBn: 'পাবলিক ওয়েবসাইট ও সিএমএস (Website & CMS)',
    moduleNameEn: 'Public Campus Website & CMS',
    icon: 'globe-alt',
    permissions: [
      { key: 'public_website.view', labelBn: 'পাবলিক ক্যাম্পাস ওয়েবসাইট দেখা ও প্রিভিউ', labelEn: 'View & Preview Public Campus Website' },
      { key: 'public_website.edit', labelBn: 'ওয়েবসাইট থিম, হিরো, পরিচিতি ও যোগাযোগ সম্পাদনা', labelEn: 'Edit Public Website Theme & Content' },
      { key: 'public_website.manage', labelBn: 'পাবলিক ওয়েবসাইট সম্পূর্ণ পরিচালনা', labelEn: 'Full Public Website Management' },
      { key: 'cms.manage', labelBn: 'সিএমএস নোটিশ, গ্যালারি ও পেজ প্রকাশ', labelEn: 'Manage CMS Notices, Gallery & Publishing' },
    ],
  },
];

// Flat list of all valid permission keys
const ALL_PERMISSION_KEYS = PERMISSION_MODULES.flatMap((m) => m.permissions.map((p) => p.key));

// Sensible Strict Defaults by Role
// TEACHER role is strictly barred from payroll.*, fees.*, accounts.*, and settings.* by default
const DEFAULT_ROLE_PERMISSIONS = {
  SUPER_ADMIN: ALL_PERMISSION_KEYS.reduce((acc, key) => ({ ...acc, [key]: true }), {}),

  INSTITUTE_ADMIN: ALL_PERMISSION_KEYS.reduce((acc, key) => ({ ...acc, [key]: true }), {}),

  CO_ADMIN: ALL_PERMISSION_KEYS.reduce((acc, key) => ({ ...acc, [key]: true }), {}),

  OFFICE_STAFF: {
    // Students & Admissions
    'students.view': true,
    'students.create': true,
    'students.edit': true,
    'students.delete': false,

    // Attendance
    'attendance.view': true,
    'attendance.mark': true,

    // Academic Structure
    'academic.view': true,
    'academic.manage': false,

    // Examinations
    'exams.view': true,
    'exams.marks_entry': true,
    'exams.manage': false,

    // Fee Invoicing & Receipts
    'fees.view': true,
    'fees.collect': true,
    'fees.manage': false,

    // Restricted Financial & Payroll
    'accounts.view': false,
    'accounts.manage': false,
    'payroll.view': false,
    'payroll.manage': false,

    // HR & Staff
    'hr.view': true,
    'hr.manage': false,

    // Communication & SMS Broadcast
    'communication.view': true,
    'communication.send': true,

    // LMS & Digital Classroom
    'lms.view': true,
    'lms.manage': false,

    // Institute Settings
    'settings.view': false,
    'settings.manage': false,
  },

  LIBRARIAN: {
    'students.view': true,
    'students.create': false,
    'students.edit': false,
    'students.delete': false,
    'attendance.view': true,
    'attendance.mark': false,
    'academic.view': true,
    'academic.manage': false,
    'exams.view': true,
    'exams.marks_entry': false,
    'exams.manage': false,
    'fees.view': false,
    'fees.collect': false,
    'fees.manage': false,
    'accounts.view': false,
    'accounts.manage': false,
    'payroll.view': false,
    'payroll.manage': false,
    'hr.view': false,
    'hr.manage': false,
    'communication.view': false,
    'communication.send': false,
    'lms.view': true,
    'lms.manage': false,
    'settings.view': false,
    'settings.manage': false,
  },

  TEACHER: {
    // Students
    'students.view': true,
    'students.create': false,
    'students.edit': false,
    'students.delete': false,

    // Attendance
    'attendance.view': true,
    'attendance.mark': true,

    // Academic
    'academic.view': true,
    'academic.manage': false,

    // Examinations
    'exams.view': true,
    'exams.marks_entry': true,
    'exams.manage': false,

    // STRICTLY FORBIDDEN: Fees, Accounts, Payroll, Settings
    'fees.view': false,
    'fees.collect': false,
    'fees.manage': false,

    'accounts.view': false,
    'accounts.manage': false,

    'payroll.view': false,
    'payroll.manage': false,

    'hr.view': false,
    'hr.manage': false,

    // Communication & LMS
    'communication.view': true,
    'communication.send': false,

    'lms.view': true,
    'lms.manage': true,

    'settings.view': false,
    'settings.manage': false,
  },

  ACCOUNTANT: {
    // Students & Attendance
    'students.view': true,
    'students.create': false,
    'students.edit': false,
    'students.delete': false,
    'attendance.view': true,
    'attendance.mark': false,

    // Academic & Exams
    'academic.view': true,
    'academic.manage': false,
    'exams.view': true,
    'exams.marks_entry': false,
    'exams.manage': false,

    // Financial Modules (Full Access for Accountant)
    'fees.view': true,
    'fees.collect': true,
    'fees.manage': true,

    'accounts.view': true,
    'accounts.manage': true,
    'accounts.manage_categories': true,
    'expenses.create': true,
    'expenses.delete': true,

    'payroll.view': true,
    'payroll.manage': true,

    'hr.view': true,
    'hr.manage': false,

    // Communication & LMS
    'communication.view': true,
    'communication.send': true,
    'lms.view': false,
    'lms.manage': false,

    'settings.view': true,
    'settings.manage': false,
  },

  STUDENT: {
    'students.view': false,
    'students.create': false,
    'students.edit': false,
    'students.delete': false,
    'attendance.view': true,
    'attendance.mark': false,
    'academic.view': true,
    'academic.manage': false,
    'exams.view': true,
    'exams.marks_entry': false,
    'exams.manage': false,
    'fees.view': true,
    'fees.collect': false,
    'fees.manage': false,
    'accounts.view': false,
    'accounts.manage': false,
    'payroll.view': false,
    'payroll.manage': false,
    'hr.view': false,
    'hr.manage': false,
    'communication.view': false,
    'communication.send': false,
    'lms.view': true,
    'lms.manage': false,
    'settings.view': false,
    'settings.manage': false,
  },

  PARENT: {
    'students.view': false,
    'students.create': false,
    'students.edit': false,
    'students.delete': false,
    'attendance.view': true,
    'attendance.mark': false,
    'academic.view': true,
    'academic.manage': false,
    'exams.view': true,
    'exams.marks_entry': false,
    'exams.manage': false,
    'fees.view': true,
    'fees.collect': false,
    'fees.manage': false,
    'accounts.view': false,
    'accounts.manage': false,
    'payroll.view': false,
    'payroll.manage': false,
    'hr.view': false,
    'hr.manage': false,
    'communication.view': false,
    'communication.send': false,
    'lms.view': true,
    'lms.manage': false,
    'settings.view': false,
    'settings.manage': false,
  },
};

// Aliases
DEFAULT_ROLE_PERMISSIONS.STAFF = DEFAULT_ROLE_PERMISSIONS.OFFICE_STAFF;
DEFAULT_ROLE_PERMISSIONS.GUARDIAN = DEFAULT_ROLE_PERMISSIONS.PARENT;

class PermissionRepository extends BaseRepository {
  constructor() {
    super('rolePermission');
    // In-memory tenant role permission cache: key = `${tenantId}:${role}:${permissionKey}` => boolean
    this.memoryOverrides = new Map();
  }

  getModules() {
    return PERMISSION_MODULES;
  }

  getAllKeys() {
    return [...ALL_PERMISSION_KEYS];
  }

  getDefaults(role) {
    const normalizedRole = role === 'GUARDIAN' ? 'PARENT' : role;
    return DEFAULT_ROLE_PERMISSIONS[normalizedRole] || {};
  }

  /**
   * Synchronous check for EJS templates using memory cache & defaults
   */
  hasPermissionSync(tenantId, role, permissionKey) {
    if (!role) return false;
    if (role === 'SUPER_ADMIN') return true;

    const normalizedRole = role === 'GUARDIAN' ? 'PARENT' : role;
    const cacheKey = `${tenantId}:${normalizedRole}:${permissionKey}`;

    if (this.memoryOverrides.has(cacheKey)) {
      return this.memoryOverrides.get(cacheKey);
    }

    const roleDefaults = this.getDefaults(normalizedRole);
    return roleDefaults[permissionKey] !== undefined ? Boolean(roleDefaults[permissionKey]) : false;
  }

  /**
   * Check if a specific role in a tenant has a permission
   * Order of evaluation:
   * 1. SUPER_ADMIN is always true
   * 2. Tenant explicit override in DB / Memory
   * 3. Sensible default for the role
   */
  async hasPermission(tenantId, role, permissionKey) {
    if (!role) return false;
    if (role === 'SUPER_ADMIN') return true;

    const normalizedRole = role === 'GUARDIAN' ? 'PARENT' : role;

    // Check in-memory cache / overrides first
    const cacheKey = `${tenantId}:${normalizedRole}:${permissionKey}`;
    if (this.memoryOverrides.has(cacheKey)) {
      return this.memoryOverrides.get(cacheKey);
    }

    // Attempt DB lookup if connected
    if (prisma && prisma.rolePermission) {
      try {
        const found = await prisma.rolePermission.findFirst({
          where: {
            tenantId,
            role: normalizedRole,
            permissionKey,
          },
        });
        if (found) {
          this.memoryOverrides.set(cacheKey, Boolean(found.isGranted));
          return Boolean(found.isGranted);
        }
      } catch (err) {
        logger.debug('[PermissionRepo] DB lookup fallback:', err.message);
      }
    }

    // Fall back to default role permission matrix
    const roleDefaults = this.getDefaults(normalizedRole);
    return roleDefaults[permissionKey] !== undefined ? Boolean(roleDefaults[permissionKey]) : false;
  }

  /**
   * Retrieves full permission matrix for all configurable roles for a tenant
   * Configurable roles: TEACHER, ACCOUNTANT, STUDENT, GUARDIAN
   */
  async getMatrix(tenantId) {
    const roles = ['TEACHER', 'ACCOUNTANT', 'STUDENT', 'GUARDIAN'];
    const matrix = {};

    for (const role of roles) {
      matrix[role] = {};
      const normalizedRole = role === 'GUARDIAN' ? 'PARENT' : role;
      const roleDefaults = this.getDefaults(normalizedRole);

      for (const key of ALL_PERMISSION_KEYS) {
        const cacheKey = `${tenantId}:${normalizedRole}:${key}`;
        if (this.memoryOverrides.has(cacheKey)) {
          matrix[role][key] = this.memoryOverrides.get(cacheKey);
        } else {
          matrix[role][key] = roleDefaults[key] !== undefined ? Boolean(roleDefaults[key]) : false;
        }
      }
    }

    return matrix;
  }

  /**
   * Updates a single permission for a tenant role
   */
  async setPermission(tenantId, role, permissionKey, isGranted) {
    const normalizedRole = role === 'GUARDIAN' ? 'PARENT' : role;
    const cacheKey = `${tenantId}:${normalizedRole}:${permissionKey}`;
    this.memoryOverrides.set(cacheKey, Boolean(isGranted));

    if (prisma && prisma.rolePermission) {
      try {
        await prisma.rolePermission.upsert({
          where: {
            tenantId_role_permissionKey: {
              tenantId,
              role: normalizedRole,
              permissionKey,
            },
          },
          update: { isGranted: Boolean(isGranted) },
          create: {
            tenantId,
            role: normalizedRole,
            permissionKey,
            isGranted: Boolean(isGranted),
          },
        });
      } catch (err) {
        logger.debug('[PermissionRepo] DB upsert fallback:', err.message);
      }
    }

    return true;
  }

  /**
   * Batch updates multiple role permissions from matrix form submission
   * @param {string} tenantId
   * @param {Object} permissionsMap e.g. { 'TEACHER': { 'payroll.view': false, ... }, ... }
   */
  async batchUpdate(tenantId, permissionsMap) {
    const roles = ['TEACHER', 'ACCOUNTANT', 'STUDENT', 'GUARDIAN'];

    for (const role of roles) {
      const normalizedRole = role === 'GUARDIAN' ? 'PARENT' : role;
      const rolePerms = permissionsMap[role] || permissionsMap[normalizedRole] || {};

      for (const key of ALL_PERMISSION_KEYS) {
        const isGranted = Boolean(rolePerms[key]);
        const cacheKey = `${tenantId}:${normalizedRole}:${key}`;
        this.memoryOverrides.set(cacheKey, isGranted);

        if (prisma && prisma.rolePermission) {
          try {
            await prisma.rolePermission.upsert({
              where: {
                tenantId_role_permissionKey: {
                  tenantId,
                  role: normalizedRole,
                  permissionKey: key,
                },
              },
              update: { isGranted },
              create: {
                tenantId,
                role: normalizedRole,
                permissionKey: key,
                isGranted,
              },
            });
          } catch (err) {
            // graceful fallback
          }
        }
      }
    }

    logger.info(`[PermissionRepo] Batch updated role permissions for tenant ${tenantId}`);
    return true;
  }

  /**
   * Resets tenant permissions back to sensible defaults
   */
  async resetToDefaults(tenantId) {
    const roles = ['TEACHER', 'ACCOUNTANT', 'STUDENT', 'PARENT', 'GUARDIAN'];

    for (const role of roles) {
      for (const key of ALL_PERMISSION_KEYS) {
        const cacheKey = `${tenantId}:${role}:${key}`;
        this.memoryOverrides.delete(cacheKey);
      }
    }

    if (prisma && prisma.rolePermission) {
      try {
        await prisma.rolePermission.deleteMany({
          where: { tenantId },
        });
      } catch (err) {
        logger.debug('[PermissionRepo] DB reset fallback:', err.message);
      }
    }

    logger.info(`[PermissionRepo] Permissions reset to default for tenant ${tenantId}`);
    return true;
  }
}

export default new PermissionRepository();
