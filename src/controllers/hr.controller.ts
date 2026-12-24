/**
 * HR & Staff Controller
 * Handles Teaching & Non-Teaching Staff Management, On-Demand Access Provisioning,
 * Daily Attendance, Leaves, and Printable Documents.
 */

const _hrService_mod = require('../services/hr.service');


const hrService = _hrService_mod?.default || _hrService_mod;
const { USER_ROLES } = require('../config/constants');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const SELECTABLE_STAFF_ROLES = [
  { key: 'TEACHER', nameEn: 'Teacher / Faculty Member', nameBn: 'শিক্ষক / অনুষদ সদস্য' },
  { key: 'OFFICE_STAFF', nameEn: 'Office Staff / Computer Operator', nameBn: 'অফিস সহকারী / কম্পিউটার অপারেটর' },
  { key: 'ACCOUNTANT', nameEn: 'Accountant / Cashier', nameBn: 'হিসাবরক্ষক / ক্যাশিয়ার' },
  { key: 'LIBRARIAN', nameEn: 'Librarian', nameBn: 'গ্রন্থাগারিক / লাইব্রেরিয়ান' },
  { key: 'CO_ADMIN', nameEn: 'Co-Admin (Sub-Administrator)', nameBn: 'সাব-অ্যাডমিন / সহকারী প্রধান' },
  { key: 'INSTITUTE_ADMIN', nameEn: 'Institute Admin (Principal)', nameBn: 'প্রতিষ্ঠান প্রধান / অ্যাডমিন' },
];

class HrController {
  /**
   * Staff Directory Interface
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const { category = 'ALL', status = 'ALL', accessStatus = 'ALL', roleGroup = '', tab = '', search = '', q = '' } = req.query;

      const activeTab = tab || roleGroup || 'ALL';
      const data = await hrService.getStaffDirectory(tenant.id, {
        category,
        status,
        accessStatus,
        roleGroup: activeTab,
        search: search || q,
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          ...data,
        });
      }

      res.render('admin/hr/index', {
        title: `স্টাফ, রোল ও অ্যাক্সেস ব্যবস্থাপনা (HR) - ${tenant.name}`,
        tenant,
        ...data,
        selectableRoles: SELECTABLE_STAFF_ROLES,
        filters: { category, status, accessStatus, tab: activeTab, search: search || q },
      });
    } catch (err) {
      logger.error('[HrController] index error:', err);
      next(err);
    }
  }

  /**
   * 360-Degree Staff Profile View
   */
  async profile(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const profileData = await hrService.getStaffProfile(tenant.id, id);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          ...profileData,
        });
      }

      res.render('admin/hr/profile', {
        title: `${profileData.staff.fullName} - স্টাফ প্রোফাইল`,
        tenant,
        ...profileData,
        selectableRoles: SELECTABLE_STAFF_ROLES,
      });
    } catch (err) {
      logger.error('[HrController] profile error:', err);
      next(err);
    }
  }

  /**
   * Create New Staff Member
   */
  async store(req, res, next) {
    try {
      const tenant = req.tenant;
      const payload = req.body;
      const newStaff = await hrService.createStaffMember(tenant, payload);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({
          success: true,
          message: 'স্টাফ প্রোফাইল সফলভাবে তৈরি হয়েছে!',
          staff: newStaff,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `${newStaff.fullName} এর এইচআর প্রোফাইল সফলভাবে তৈরি হয়েছে!`,
      };
      return res.redirect('/admin/hr/staff');
    } catch (err) {
      logger.error('[HrController] store error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next(err);
    }
  }

  /**
   * Update Staff Member
   */
  async update(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const updated = await hrService.updateStaffMember(tenant.id, id, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'স্টাফ তথ্য সফলভাবে হালনাগাদ করা হয়েছে!',
          staff: updated,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'স্টাফ তথ্য সফলভাবে আপডেট করা হয়েছে।',
      };
      return res.redirect(`/admin/hr/staff/${id}`);
    } catch (err) {
      logger.error('[HrController] update error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next(err);
    }
  }

  /**
   * Delete Staff Member
   */
  async delete(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const deleted = await hrService.deleteStaffMember(tenant.id, id, req.user);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'স্টাফ অ্যাকাউন্টটি সফলভাবে অপসারিত হয়েছে।',
          deleted,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'স্টাফ অ্যাকাউন্টটি অপসারণ করা হয়েছে।',
      };
      return res.redirect('/admin/hr/staff');
    } catch (err) {
      logger.error('[HrController] delete error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next(err);
    }
  }

  /**
   * ON-DEMAND ACCESS: Grant Software Login Credentials
   */
  async grantAccess(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const { email, phone, password, role, customPermissions } = req.body;

      const result = await hrService.grantAccess(
        tenant.id,
        id,
        {
          email,
          phone,
          password,
          role,
          customPermissions,
        },
        req.user
      );

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: `${result.staff.fullName} এর সফটওয়্যার লগইন সফলভাবে সক্রিয় করা হয়েছে!`,
          staff: result.staff,
          user: {
            id: result.user.id,
            email: result.user.email,
            phone: result.user.phone,
            role: result.user.role,
          },
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `${result.staff.fullName} এর সফটওয়্যার লগইন এক্সেস দেওয়া হয়েছে।`,
      };
      return res.redirect(`/admin/hr/staff/${id}`);
    } catch (err) {
      logger.error('[HrController] grantAccess error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next(err);
    }
  }

  /**
   * ON-DEMAND ACCESS: Revoke Software Login Access
   */
  async revokeAccess(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const result = await hrService.revokeAccess(tenant.id, id, req.user);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: `${result.staff.fullName} এর সফটওয়্যার এক্সেস সফলভাবে প্রত্যাহার করা হয়েছে। এইচআর হিস্ট্রি সংরক্ষিত রয়েছে।`,
          staff: result.staff,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'info',
        message: 'সফটওয়্যার লগইন এক্সেস প্রত্যাহার করা হয়েছে।',
      };
      return res.redirect(`/admin/hr/staff/${id}`);
    } catch (err) {
      logger.error('[HrController] revokeAccess error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next(err);
    }
  }

  /**
   * UNIFIED ROLE & ACCESS MANAGEMENT ENDPOINT
   */
  async manageAccess(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const result = await hrService.manageAccess(tenant.id, id, req.body, req.user);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: result.staff.hasSystemAccess
            ? `${result.staff.fullName}-এর রোল (${result.staff.role}) ও লগইন অ্যাক্সেস সফলভাবে আপডেট করা হয়েছে।`
            : `${result.staff.fullName}-এর সফটওয়্যার লগইন এক্সেস বন্ধ করা হয়েছে। এইচআর রেকর্ড সুরক্ষিত রয়েছে।`,
          staff: result.staff,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'স্টাফ রোল ও অ্যাক্সেস সেটিংস আপডেট হয়েছে।',
      };
      return res.redirect('/admin/hr/staff');
    } catch (err) {
      logger.error('[HrController] manageAccess error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next(err);
    }
  }

  /**
   * ON-DEMAND ACCESS: Reset Password
   */
  async resetPassword(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const { newPassword, autoGenerate } = req.body;

      const result = await hrService.resetPassword(tenant.id, id, newPassword, autoGenerate);

      return res.json({
        success: true,
        message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!',
        ...result,
      });
    } catch (err) {
      logger.error('[HrController] resetPassword error:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  }

  /**
   * Daily Staff Attendance Sheet
   */
  async attendance(req, res, next) {
    try {
      const tenant = req.tenant;
      const date = req.query.date || new Date().toISOString().split('T')[0];
      const records = await hrService.getDailyAttendanceSheet(tenant.id, date);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, date, records });
      }

      res.render('admin/hr/attendance', {
        title: `স্টাফ দৈনিক ক্লাসহাজিরা - ${tenant.name}`,
        tenant,
        date,
        records,
      });
    } catch (err) {
      logger.error('[HrController] attendance error:', err);
      next(err);
    }
  }

  /**
   * Save Daily Staff Attendance
   */
  async saveAttendance(req, res, next) {
    try {
      const tenant = req.tenant;
      const { date, records } = req.body;
      const parsedRecords = Array.isArray(records) ? records : JSON.parse(records || '[]');
      const saved = await hrService.saveDailyAttendanceSheet(tenant.id, date, parsedRecords);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: `${saved.length} জন স্টাফের দৈনিক হাজিরা সংরক্ষিত হয়েছে!`,
          saved,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'স্টাফ হাজিরা সফলভাবে সংরক্ষিত হয়েছে।',
      };
      return res.redirect(`/admin/hr/attendance?date=${date}`);
    } catch (err) {
      logger.error('[HrController] saveAttendance error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next(err);
    }
  }

  /**
   * Leaves Management Dashboard
   */
  async leaves(req, res, next) {
    try {
      const tenant = req.tenant;
      const { status = 'ALL', staffId } = req.query;
      const [applications, staffList] = await Promise.all([
        hrService.getLeaveApplications(tenant.id, { status, staffId }),
        hrService.getStaffDirectory(tenant.id, { status: 'ACTIVE' }),
      ]);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, applications });
      }

      res.render('admin/hr/leaves', {
        title: `ছুটি ব্যবস্থাপনা (Leave Management) - ${tenant.name}`,
        tenant,
        applications,
        staffList: staffList.staffList,
        filters: { status, staffId },
      });
    } catch (err) {
      logger.error('[HrController] leaves error:', err);
      next(err);
    }
  }

  /**
   * Apply Leave Application
   */
  async applyLeave(req, res, next) {
    try {
      const tenant = req.tenant;
      const { staffId, leaveType, startDate, endDate, hours, reason, autoApprove } = req.body;
      const leaveRules = req.tenantConfig?.extraSettingsJson?.leaveRules || {};
      const isSeniorApprover = ['SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN'].includes(req.user?.role);

      const newLeave = await hrService.applyLeave(tenant.id, staffId, {
        leaveType,
        startDate,
        endDate,
        hours: hours !== undefined && hours !== '' ? Number(hours) : undefined,
        reason,
        autoApprove: autoApprove === true || autoApprove === 'true',
        isSeniorApprover,
        maxDirectGrantHours: Number(leaveRules.maxDirectGrantHours ?? 6),
        maxDirectGrantDays: Number(leaveRules.maxDirectGrantDays ?? 1),
        designatedApproverRole: leaveRules.escalationTargetRole || 'INSTITUTE_ADMIN',
        approverUserId: leaveRules.approverUserId || null,
        approvedBy: req.user?.fullName || 'Institute Admin',
      });

      if (newLeave.status === 'PENDING_APPROVAL') {
        try {
          const _eventDispatcher_mod = require('../services/eventDispatcher');

          const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
          await eventDispatcher.dispatch('hr.leave_escalated', {
            tenantId: tenant.id,
            leaveId: newLeave.id,
            staffId,
            requestedHours: newLeave.requestedHours,
            designatedApproverRole: newLeave.designatedApproverRole,
            approverUserId: newLeave.approverUserId,
          });
        } catch (_) {}
      }

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({
          success: true,
          message: newLeave.status === 'PENDING_APPROVAL'
            ? 'নির্ধারিত সীমার বেশি হওয়ায় আবেদনটি অনুমোদনের জন্য প্রেরণ করা হয়েছে (PENDING_APPROVAL)।'
            : 'ছুটির আবেদন সফলভাবে গ্রহণ করা হয়েছে!',
          leave: newLeave,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'ছুটির আবেদন সফলভাবে সাবমিট করা হয়েছে।',
      };
      return res.redirect('/admin/hr/leaves');
    } catch (err) {
      logger.error('[HrController] applyLeave error:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next(err);
    }
  }

  /**
   * Approve / Reject Leave Application
   */
  async updateLeaveStatus(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const { status, adminRemarks } = req.body;
      const approvedBy = req.user?.fullName || 'Institute Admin';

      const updated = await hrService.updateLeaveStatus(tenant.id, id, status, adminRemarks, approvedBy);

      return res.json({
        success: true,
        message: `ছুটির আবেদনটি ${status === 'APPROVED' ? 'অনুমোদিত' : 'প্রত্যাখ্যাত'} করা হয়েছে!`,
        leave: updated,
      });
    } catch (err) {
      logger.error('[HrController] updateLeaveStatus error:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  }

  /**
   * Printable Digital Staff ID Card
   */
  async idCard(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const idData = await hrService.getStaffIdCardData(tenant, id);

      res.render('admin/hr/print/id_card', {
        layout: false,
        title: `Staff ID Card - ${idData.staff.fullName}`,
        ...idData,
      });
    } catch (err) {
      logger.error('[HrController] idCard error:', err);
      next(err);
    }
  }

  /**
   * Printable Appointment Letter
   */
  async appointmentLetter(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const letterData = await hrService.getAppointmentLetterData(tenant, id);

      res.render('admin/hr/print/appointment_letter', {
        layout: false,
        title: `Appointment Letter - ${letterData.staff.fullName}`,
        ...letterData,
      });
    } catch (err) {
      logger.error('[HrController] appointmentLetter error:', err);
      next(err);
    }
  }

  /**
   * Printable Experience Certificate
   */
  async experienceLetter(req, res, next) {
    try {
      const tenant = req.tenant;
      const { id } = req.params;
      const letterData = await hrService.getExperienceLetterData(tenant, id);

      res.render('admin/hr/print/experience_letter', {
        layout: false,
        title: `Experience Certificate - ${letterData.staff.fullName}`,
        ...letterData,
      });
    } catch (err) {
      logger.error('[HrController] experienceLetter error:', err);
      next(err);
    }
  }
}

export default new HrController();
