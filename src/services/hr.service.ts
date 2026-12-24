/**
 * HR & Staff Service
 * Coordinates Teaching & Non-Teaching Staff Management,
 * On-Demand Software Login Provisioning, Leave Workflows, and Printable Credentials.
 */

const _hrRepository_mod = require('../repositories/hr.repository');


const hrRepository = _hrRepository_mod?.default || _hrRepository_mod;
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const _permissionRepository_mod = require('../repositories/permission.repository');

const permissionRepository = _permissionRepository_mod?.default || _permissionRepository_mod;
const { generateQRCodeDataURI } = require('./qrService');
const { toBanglaNumber, formatDate } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class HrService {
  /**
   * Get Staff Directory with category counts, role defaults, and filters
   */
  async getStaffDirectory(tenantId, filters = {}) {
    const allStaff = await hrRepository.listStaff(tenantId, {});
    const filteredStaff = await hrRepository.listStaff(tenantId, filters);

    // Counts
    const counts = {
      total: allStaff.length,
      admins: allStaff.filter(s => ['INSTITUTE_ADMIN', 'CO_ADMIN'].includes(s.role)).length,
      teaching: allStaff.filter(s => s.category === 'TEACHING').length,
      nonTeaching: allStaff.filter(s => s.category === 'NON_TEACHING').length,
      supportStaff: allStaff.filter(s => s.category === 'NON_TEACHING' && !['INSTITUTE_ADMIN', 'CO_ADMIN'].includes(s.role)).length,
      withAccess: allStaff.filter(s => s.hasSystemAccess === true).length,
      hrOnly: allStaff.filter(s => s.hasSystemAccess === false).length,
      active: allStaff.filter(s => s.status === 'ACTIVE').length,
      onLeave: allStaff.filter(s => s.status === 'ON_LEAVE').length,
    };

    const roleDefaults = {};
    ['INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'ACCOUNTANT', 'TEACHER', 'LIBRARIAN'].forEach((r) => {
      roleDefaults[r] = permissionRepository.getDefaults(r);
    });

    return {
      staffList: filteredStaff,
      counts,
      modules: permissionRepository.getModules(),
      allPermissionKeys: permissionRepository.getAllKeys(),
      roleDefaults,
    };
  }

  /**
   * Get single staff profile with complete history
   */
  async getStaffProfile(tenantId, staffId) {
    const staff = await hrRepository.findById(tenantId, staffId);
    if (!staff) throw new Error('Staff member not found');

    const [leaves, attendanceSummary, leaveBalances] = await Promise.all([
      hrRepository.listLeaves(tenantId, { staffId }),
      hrRepository.getMonthlyAttendanceSummary(tenantId, staffId, new Date().getMonth() + 1, new Date().getFullYear()),
      hrRepository.getLeaveBalances(tenantId, staffId),
    ]);

    return {
      staff,
      leaves,
      attendanceSummary,
      leaveBalances,
    };
  }

  /**
   * Add new staff member
   */
  async createStaffMember(tenant, data) {
    const tenantCode = tenant.code || 'SCHL';
    return hrRepository.createStaff(tenant.id, data, tenantCode);
  }

  /**
   * Update staff member details
   */
  async updateStaffMember(tenantId, staffId, data) {
    return hrRepository.updateStaff(tenantId, staffId, data);
  }

  /**
   * Delete staff member
   */
  async deleteStaffMember(tenantId, staffId, actorUser = null) {
    return hrRepository.deleteStaff(tenantId, staffId, actorUser);
  }

  /**
   * ON-DEMAND ACCESS: Grant software login credentials
   */
  async grantAccess(tenantId, staffId, accessPayload, actorUser = null) {
    return hrRepository.grantAccess(tenantId, staffId, accessPayload, actorUser);
  }

  /**
   * ON-DEMAND ACCESS: Revoke software login credentials
   */
  async revokeAccess(tenantId, staffId, actorUser = null) {
    return hrRepository.revokeAccess(tenantId, staffId, actorUser);
  }

  /**
   * UNIFIED ACCESS & ROLE MANAGEMENT: Toggle login ON/OFF, assign/change role & permissions
   */
  async manageAccess(tenantId, staffId, payload, actorUser = null) {
    return hrRepository.manageAccess(tenantId, staffId, payload, actorUser);
  }

  /**
   * Reset Password
   */
  async resetPassword(tenantId, staffId, newPassword, autoGenerate) {
    return hrRepository.resetPassword(tenantId, staffId, newPassword, autoGenerate);
  }

  /**
   * Generate Staff ID Card data with verifiable QR Code
   */
  async getStaffIdCardData(tenant, staffId) {
    const staff = await hrRepository.findById(tenant.id, staffId);
    if (!staff) throw new Error('Staff member not found');

    const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
    const verifyToken = staff.verifyToken || `VRF-${staff.employeeId}`;
    const verifyUrl = `http://${tenant.subdomain}.${baseDomain}/verify/staff/${verifyToken}`;
    const qrCodeDataURI = generateQRCodeDataURI(verifyUrl, { size: 130 });

    return {
      staff,
      tenant,
      qrCodeDataURI,
      verifyUrl,
      toBanglaNumber,
      formatDate,
    };
  }

  /**
   * Generate Appointment Letter data
   */
  async getAppointmentLetterData(tenant, staffId) {
    const staff = await hrRepository.findById(tenant.id, staffId);
    if (!staff) throw new Error('Staff member not found');

    const grossSalary = Number(staff.basicSalary || 0) +
      Number(staff.houseRent || 0) +
      Number(staff.medicalAllowance || 0) +
      Number(staff.transportAllowance || 0) +
      Number(staff.specialAllowance || 0);

    return {
      staff,
      tenant,
      grossSalary,
      issueDate: formatDate(new Date(), 'bn'),
      joiningDateFormatted: formatDate(staff.joiningDate, 'bn'),
      toBanglaNumber,
    };
  }

  /**
   * Generate Experience Certificate data
   */
  async getExperienceLetterData(tenant, staffId) {
    const staff = await hrRepository.findById(tenant.id, staffId);
    if (!staff) throw new Error('Staff member not found');

    return {
      staff,
      tenant,
      issueDate: formatDate(new Date(), 'bn'),
      joiningDateFormatted: formatDate(staff.joiningDate, 'bn'),
      toBanglaNumber,
    };
  }

  /**
   * Staff Daily Attendance
   */
  async getDailyAttendanceSheet(tenantId, date) {
    return hrRepository.getDailyAttendance(tenantId, date);
  }

  async saveDailyAttendanceSheet(tenantId, date, records) {
    return hrRepository.saveDailyAttendance(tenantId, date, records);
  }

  /**
   * Leave Management
   */
  async getLeaveApplications(tenantId, filters = {}) {
    return hrRepository.listLeaves(tenantId, filters);
  }

  async applyLeave(tenantId, staffId, leaveData) {
    return hrRepository.applyLeave(tenantId, staffId, leaveData);
  }

  async updateLeaveStatus(tenantId, leaveId, status, adminRemarks, approvedBy) {
    return hrRepository.updateLeaveStatus(tenantId, leaveId, status, adminRemarks, approvedBy);
  }
}

export default new HrService();
