/**
 * Attendance Service
 * Coordinates manual class attendance, Alpine.js bulk updates,
 * real-time RFID/Biometric hardware webhook punches, and reporting.
 */

const _attendanceRepository_mod = require('../repositories/attendance.repository');


const attendanceRepository = _attendanceRepository_mod?.default || _attendanceRepository_mod;
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class AttendanceService {
  /**
   * Loads class-wise attendance sheet for date
   */
  async getClassAttendanceSheet(tenant, { classId, sectionId, date }) {
    return attendanceRepository.getClassAttendanceSheet(tenant.id, classId, sectionId, date);
  }

  /**
   * Submits manual attendance sheet from web UI
   */
  async submitAttendance(tenant, { classId, sectionId, date, records, recordedBy }) {
    if (!records || !Array.isArray(records)) {
      throw new Error('Attendance records array is required');
    }
    const _studentLeaveService_mod = require('./studentLeave.service');

    const studentLeaveService = _studentLeaveService_mod?.default || _studentLeaveService_mod;
    const targetDate = date ? new Date(date) : new Date();
    const sanitizedRecords = await Promise.all(
      records.map(async (rec) => {
        if ((rec.status === 'ABSENT' || rec.status === 'LATE') && rec.studentId) {
          const onApprovedLeave = await studentLeaveService.hasApprovedLeaveForStudent(tenant.id, rec.studentId, targetDate);
          if (onApprovedLeave) {
            return { ...rec, status: 'ON_LEAVE', remarks: rec.remarks || 'অনুমোদিত ছুটি (Approved Leave)' };
          }
        }
        return rec;
      })
    );
    return attendanceRepository.saveClassAttendance(
      tenant.id,
      classId,
      sectionId,
      date,
      sanitizedRecords,
      recordedBy || 'Teacher'
    );
  }

  /**
   * Processes hardware punch logs received via REST API webhook
   * Route: POST /api/v1/attendance/device-punch
   *
   * Supports both single punch object and batch punches array:
   * [
   *   { "deviceSn": "ZKT-01", "userDeviceCode": "RFID-RMSC-1001", "punchTime": "2026-02-24T08:15:00Z" }
   * ]
   */
  async processDevicePunchWebhook(payload, tenantHeaderId = null) {
    const rawPunches = Array.isArray(payload) ? payload : (payload.punches || [payload]);
    const results = [];

    for (const punch of rawPunches) {
      try {
        // Resolve tenant
        let targetTenantId = punch.tenantId || tenantHeaderId;

        if (!targetTenantId && punch.tenantCode) {
          const tenant = await tenantRepository.findByCode(punch.tenantCode);
          if (tenant) targetTenantId = tenant.id;
        }

        if (!targetTenantId) {
          // Default to first school tenant if standalone IoT device without tenant tag
          const allTenants = await tenantRepository.findAllTenants();
          targetTenantId = allTenants[0] ? allTenants[0].id : 'ten-school-001';
        }

        const punchResult = await attendanceRepository.processDevicePunch(targetTenantId, punch);
        results.push(punchResult);
      } catch (err) {
        logger.error('Error processing individual device punch:', err);
        results.push({
          success: false,
          userDeviceCode: punch.userDeviceCode,
          error: err.message,
        });
      }
    }

    const matchedCount = results.filter(r => r.matched).length;
    const duplicateCount = results.filter(r => r.isDuplicate).length;

    return {
      success: true,
      totalReceived: rawPunches.length,
      matchedCount,
      duplicateCount,
      results,
    };
  }

  /**
   * Retrieves overall tenant attendance statistics
   */
  async getTenantAttendanceOverview(tenantId, date) {
    return attendanceRepository.getTenantAttendanceOverview(tenantId, date);
  }
}

export default new AttendanceService();
