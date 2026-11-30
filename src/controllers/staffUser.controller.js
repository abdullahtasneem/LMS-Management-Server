/**
 * Staff & Office User Management Controller
 * Handles creation, role assignment, granular permission management,
 * and status toggling for Institute Sub-Admins, Operators, and Staff.
 */

const userRepository = require('../repositories/user.repository');
const permissionRepository = require('../repositories/permission.repository');
const permissionService = require('../services/permission.service');
const { USER_ROLES } = require('../config/constants');
const logger = require('../utils/logger');

const SELECTABLE_ROLES = [
  {
    key: 'CO_ADMIN',
    nameEn: 'Co-Admin (Sub-Administrator)',
    nameBn: 'সাব-অ্যাডমিন / সহকারী প্রধান',
    description: 'উচ্চ ক্ষমতা সম্পন্ন প্রশাসনিক সহকারী। প্রতিষ্ঠানের অধিকাংশ মডিউলে পূর্ণ প্রবেশাধিকার।',
    badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  },
  {
    key: 'OFFICE_STAFF',
    nameEn: 'Office Staff / Computer Operator',
    nameBn: 'অফিস সহকারী / কম্পিউটার অপারেটর',
    description: 'দৈনন্দিন ভর্তি, শিক্ষার্থী রেকর্ড, হাজিরা ও মানি রিসিট কালেকশন পরিচালনাকারী।',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  {
    key: 'ACCOUNTANT',
    nameEn: 'Accountant / Cashier',
    nameBn: 'হিসাবরক্ষক / ক্যাশিয়ার',
    description: 'ফি আদায়, ভাউচার এন্ট্রি, খরচ ট্র্যাকিং ও স্টাফ পেরোল পরিচালনাকারী।',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  {
    key: 'TEACHER',
    nameEn: 'Teacher / Faculty Member',
    nameBn: 'শিক্ষক / অনুষদ সদস্য',
    description: 'ক্লাসরুম হাজিরা, পরীক্ষার নম্বর এন্ট্রি ও ডিজিটাল লেকচার আপলোডকারী।',
    badgeColor: 'bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  },
  {
    key: 'LIBRARIAN',
    nameEn: 'Librarian / Resource Officer',
    nameBn: 'গ্রন্থাগারিক / লাইব্রেরিয়ান',
    description: 'পাঠ্যবই ও লাইব্রেরি রিসোর্স ব্যবস্থাপনা।',
    badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  },
];

class StaffUserController {
  /**
   * Render Staff Users Management Directory & Creation Interface
   */
  async index(req, res, next) {
    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      const actorRole = req.user?.role || 'INSTITUTE_ADMIN';

      // Query filters
      const roleFilter = req.query.role || '';
      const statusFilter = req.query.status || '';
      const searchQuery = req.query.search || '';

      const staffList = await userRepository.listStaffByTenant(tenantId, {
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        search: searchQuery || undefined,
      });

      const modules = permissionRepository.getModules();
      const allPermissionKeys = permissionRepository.getAllKeys();

      // Get role defaults for dynamic Alpine.js preset selection
      const roleDefaults = {};
      SELECTABLE_ROLES.forEach((r) => {
        roleDefaults[r.key] = permissionRepository.getDefaults(r.key);
      });

      res.render('admin/staff-users/index', {
        title: 'স্টাফ ও সাব-অ্যাডমিন ব্যবস্থাপনা - RizeX EduCloud',
        staffList,
        selectableRoles: SELECTABLE_ROLES,
        modules,
        allPermissionKeys,
        roleDefaults,
        actorRole,
        filters: {
          role: roleFilter,
          status: statusFilter,
          search: searchQuery,
        },
        counts: {
          total: staffList.length,
          active: staffList.filter((s) => s.status === 'ACTIVE').length,
          inactive: staffList.filter((s) => s.status === 'INACTIVE').length,
        },
      });
    } catch (err) {
      logger.error('[StaffUserController] index error:', err);
      next(err);
    }
  }

  /**
   * JSON API to list staff members
   */
  async listJson(req, res, next) {
    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      const staffList = await userRepository.listStaffByTenant(tenantId, req.query);
      return res.json({ success: true, data: staffList });
    } catch (err) {
      logger.error('[StaffUserController] listJson error:', err);
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Create New Staff / Sub-Admin User
   */
  async create(req, res, next) {
    const isApiRequest = req.xhr || req.headers.accept?.includes('json');

    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      const actorRole = req.user?.role || 'INSTITUTE_ADMIN';

      const {
        fullName,
        fullNameBn,
        designation,
        gender,
        email,
        phone,
        username,
        password,
        role,
        status,
        customPermissions,
      } = req.body;

      if (!fullName || !fullName.trim()) {
        const msg = 'পূর্ণ নাম (Full Name) প্রদান করা আবশ্যক।';
        if (isApiRequest) return res.status(400).json({ success: false, message: msg });
        return res.redirect(`/admin/staff-users?error=${encodeURIComponent(msg)}`);
      }

      if (!role) {
        const msg = 'স্টাফের নির্ধারিত রোল নির্বাচন করুন।';
        if (isApiRequest) return res.status(400).json({ success: false, message: msg });
        return res.redirect(`/admin/staff-users?error=${encodeURIComponent(msg)}`);
      }

      // Parse custom permissions if passed as string
      let parsedPermissions = null;
      if (typeof customPermissions === 'string') {
        try {
          parsedPermissions = JSON.parse(customPermissions);
        } catch (e) {
          parsedPermissions = null;
        }
      } else if (typeof customPermissions === 'object') {
        parsedPermissions = customPermissions;
      }

      const newStaff = await userRepository.createStaffMember(
        tenantId,
        {
          fullName: fullName.trim(),
          fullNameBn: fullNameBn ? fullNameBn.trim() : fullName.trim(),
          designation: designation ? designation.trim() : 'Staff Member',
          gender: gender || 'MALE',
          email: email ? email.trim().toLowerCase() : null,
          phone: phone ? phone.trim() : null,
          username: username ? username.trim().toLowerCase() : undefined,
          password: password && password.trim() ? password.trim() : 'admin123',
          role,
          status: status || 'ACTIVE',
          customPermissions: parsedPermissions,
        },
        actorRole
      );

      logger.info(`[StaffUserController] Staff user created: ${newStaff.id} (${newStaff.role}) by ${actorRole}`);

      if (isApiRequest) {
        return res.status(201).json({
          success: true,
          message: 'নতুন স্টাফ ব্যবহারকারী সফলভাবে তৈরি করা হয়েছে।',
          user: newStaff,
        });
      }

      return res.redirect('/admin/staff-users?success=created');
    } catch (err) {
      logger.warn('[StaffUserController] create error:', err.message);
      if (isApiRequest) {
        const statusCode = err.message.includes('অননুমোদিত') || err.message.includes('Forbidden') ? 403 : 400;
        return res.status(statusCode).json({ success: false, message: err.message });
      }
      return res.redirect(`/admin/staff-users?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Update Staff Member Details & Permissions
   */
  async update(req, res, next) {
    const isApiRequest = req.xhr || req.headers.accept?.includes('json');
    const { id } = req.params;

    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      const actorRole = req.user?.role || 'INSTITUTE_ADMIN';

      const {
        fullName,
        fullNameBn,
        designation,
        gender,
        email,
        phone,
        password,
        role,
        status,
        customPermissions,
      } = req.body;

      // Parse custom permissions
      let parsedPermissions = undefined;
      if (customPermissions !== undefined) {
        if (typeof customPermissions === 'string') {
          try {
            parsedPermissions = JSON.parse(customPermissions);
          } catch (e) {
            parsedPermissions = null;
          }
        } else {
          parsedPermissions = customPermissions;
        }
      }

      const updated = await userRepository.updateStaffMember(
        id,
        tenantId,
        {
          fullName,
          fullNameBn,
          designation,
          gender,
          email,
          phone,
          password,
          role,
          status,
          customPermissions: parsedPermissions,
        },
        actorRole
      );

      logger.info(`[StaffUserController] Staff user updated: ${id} by ${actorRole}`);

      if (isApiRequest) {
        return res.json({
          success: true,
          message: 'স্টাফ তথ্য ও পারমিশন সফলভাবে আপডেট করা হয়েছে।',
          user: updated,
        });
      }

      return res.redirect('/admin/staff-users?success=updated');
    } catch (err) {
      logger.warn('[StaffUserController] update error:', err.message);
      if (isApiRequest) {
        const statusCode = err.message.includes('অননুমোদিত') || err.message.includes('সুপার') ? 403 : 400;
        return res.status(statusCode).json({ success: false, message: err.message });
      }
      return res.redirect(`/admin/staff-users?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Toggle Staff Active / Inactive Status
   */
  async toggleStatus(req, res, next) {
    const isApiRequest = req.xhr || req.headers.accept?.includes('json');
    const { id } = req.params;

    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      const actorRole = req.user?.role || 'INSTITUTE_ADMIN';

      const updated = await userRepository.toggleStaffStatus(id, tenantId, actorRole);

      logger.info(`[StaffUserController] Toggled status for ${id} to ${updated.status} by ${actorRole}`);

      if (isApiRequest) {
        return res.json({
          success: true,
          message: `স্টাফ স্ট্যাটাস সফলভাবে ${updated.status === 'ACTIVE' ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয় (Inactive)'} করা হয়েছে।`,
          status: updated.status,
          user: updated,
        });
      }

      return res.redirect('/admin/staff-users?success=status_toggled');
    } catch (err) {
      logger.warn('[StaffUserController] toggleStatus error:', err.message);
      if (isApiRequest) {
        const statusCode = err.message.includes('নিষ্ক্রিয় করা যাবে না') ? 403 : 400;
        return res.status(statusCode).json({ success: false, message: err.message });
      }
      return res.redirect(`/admin/staff-users?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Delete Staff User
   */
  async delete(req, res, next) {
    const isApiRequest = req.xhr || req.headers.accept?.includes('json');
    const { id } = req.params;

    try {
      const tenantId = req.tenant?.id || req.user?.tenantId || 'ten-school-001';
      const actorRole = req.user?.role || 'INSTITUTE_ADMIN';

      await userRepository.deleteStaffUser(id, tenantId, actorRole);

      logger.info(`[StaffUserController] Deleted staff user ${id} by ${actorRole}`);

      if (isApiRequest) {
        return res.json({
          success: true,
          message: 'স্টাফ অ্যাকাউন্টটি সফলভাবে মুছে ফেলা হয়েছে।',
        });
      }

      return res.redirect('/admin/staff-users?success=deleted');
    } catch (err) {
      logger.warn('[StaffUserController] delete error:', err.message);
      if (isApiRequest) {
        const statusCode = err.message.includes('অনুমতি নেই') || err.message.includes('মুছে ফেলা যাবে না') ? 403 : 400;
        return res.status(statusCode).json({ success: false, message: err.message });
      }
      return res.redirect(`/admin/staff-users?error=${encodeURIComponent(err.message)}`);
    }
  }
}

module.exports = new StaffUserController();
