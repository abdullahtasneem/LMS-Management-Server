/**
 * Attendance Repository
 * Class-wise attendance sheets, biometric/RFID device punch processors, and statistics.
 */

import BaseRepository from './base.repository';
const _studentRepository_mod = require('./student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class AttendanceRepository extends BaseRepository {
  constructor() {
    super('studentAttendance');
    // In-memory attendance store: key = `${tenantId}_${dateString}_${studentId}`
    this.memoryAttendance = new Map();
    this.memoryDeviceLogs = [];
    this.initSeedAttendance();
  }

  initSeedAttendance() {
    try {
      const students = studentRepository.memoryStudents || [];
      // Populate attendance for today and the past 6 days (total 7 days)
      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const d = new Date();
        d.setDate(d.getDate() - dayOffset);
        const dateStr = this.formatDateKey(d);

        students.forEach((student, idx) => {
          const tenantId = student.tenantId;
          const recordKey = `${tenantId}_${dateStr}_${student.id}`;
          if (this.memoryAttendance.has(recordKey)) return;

          // Deterministic pattern: Mostly PRESENT, occasionally LATE or ABSENT
          let status = 'PRESENT';
          let method = idx % 2 === 0 ? 'RFID_CARD' : 'MANUAL';
          let inTime = new Date(d);
          inTime.setHours(7, 45 + (idx % 20), 0);

          if (dayOffset === 0) {
            // Today's distribution
            if (idx === 1) {
              status = 'ABSENT';
              inTime = null;
            } else if (idx === 2) {
              status = 'LATE';
              inTime.setHours(8, 42, 0);
            }
          } else {
            // Past days distribution
            if ((idx + dayOffset) % 7 === 0) {
              status = 'ABSENT';
              inTime = null;
            } else if ((idx + dayOffset) % 5 === 0) {
              status = 'LATE';
              inTime.setHours(8, 35, 0);
            }
          }

          const activeEnrollment = student.enrollments && student.enrollments[0];
          const attendanceRecord = {
            id: `att-seed-${tenantId}-${dateStr}-${student.id}`,
            tenantId,
            studentId: student.id,
            studentName: student.user ? student.user.fullName : 'Student',
            studentNameBn: student.user ? student.user.fullNameBn : 'শিক্ষার্থী',
            rollNumber: activeEnrollment ? activeEnrollment.rollNumber : 1,
            classId: activeEnrollment ? activeEnrollment.classId : 'c-01',
            className: activeEnrollment ? activeEnrollment.className : 'Class',
            sectionId: activeEnrollment ? activeEnrollment.sectionId : 'sec-01',
            date: dateStr,
            status,
            method,
            remarks: status === 'ABSENT' ? 'অনুপস্থিত' : (status === 'LATE' ? 'দেরিতে প্রবেশ' : 'নিয়মিত হাজিরা'),
            inTime,
            recordedById: 'System/Class Teacher',
            createdAt: inTime || new Date(),
            updatedAt: inTime || new Date(),
          };

          this.memoryAttendance.set(recordKey, attendanceRecord);
        });
      }
    } catch (err) {
      logger.error('Failed to initialize seed attendance:', err);
    }
  }

  formatDateKey(date) {
    const d = new Date(date || new Date());
    return d.toISOString().split('T')[0];
  }

  /**
   * Retrieves class attendance sheet for a specific section and date.
   * If not yet taken, returns all enrolled students with default status 'PRESENT'.
   */
  async getClassAttendanceSheet(tenantId, classId, sectionId, dateInput) {
    const dateStr = this.formatDateKey(dateInput);

    // 1. Get all students enrolled in this section
    const { students } = await studentRepository.findStudents(tenantId, {
      classId,
      sectionId,
      limit: 100,
    });

    let isAttendanceTaken = false;
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let leaveCount = 0;

    const sheet = students.map(student => {
      const activeEnrollment = student.enrollments && student.enrollments[0];
      const rollNumber = activeEnrollment ? activeEnrollment.rollNumber : 1;

      // Check for existing saved attendance record
      const recordKey = `${tenantId}_${dateStr}_${student.id}`;
      const savedRecord = this.memoryAttendance.get(recordKey);

      let status = 'PRESENT';
      let remarks = '';
      let inTime = null;
      let method = 'MANUAL';

      if (savedRecord) {
        isAttendanceTaken = true;
        status = savedRecord.status;
        remarks = savedRecord.remarks || '';
        inTime = savedRecord.inTime;
        method = savedRecord.method;
      }

      if (status === 'PRESENT') presentCount++;
      else if (status === 'ABSENT') absentCount++;
      else if (status === 'LATE') lateCount++;
      else if (status === 'LEAVE' || status === 'HALF_DAY') leaveCount++;

      return {
        studentId: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user.fullName,
        fullNameBn: student.user.fullNameBn || student.user.fullName,
        avatarUrl: student.user.avatarUrl,
        rollNumber,
        status,
        remarks,
        inTime,
        method,
      };
    });

    // Sort by roll number
    sheet.sort((a, b) => a.rollNumber - b.rollNumber);

    const totalStudents = sheet.length;
    const presentRate = totalStudents > 0 ? Math.round(((presentCount + lateCount) / totalStudents) * 100) : 0;

    return {
      date: dateStr,
      classId,
      sectionId,
      isAttendanceTaken,
      totalStudents,
      presentCount,
      absentCount,
      lateCount,
      leaveCount,
      presentRate,
      students: sheet,
    };
  }

  /**
   * Saves class-wise attendance batch submitted from web UI
   */
  async saveClassAttendance(tenantId, classId, sectionId, dateInput, records, recordedBy = 'Teacher') {
    const dateStr = this.formatDateKey(dateInput);
    const savedList = [];

    for (const record of records) {
      const studentId = record.studentId;
      const status = record.status || 'PRESENT';
      const remarks = record.remarks || '';
      const method = record.method || 'MANUAL';

      const recordKey = `${tenantId}_${dateStr}_${studentId}`;
      const attendanceData = {
        id: `att-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        tenantId,
        studentId,
        classId,
        sectionId,
        date: dateStr,
        status,
        method,
        remarks,
        recordedById: recordedBy,
        inTime: record.inTime || new Date(),
        updatedAt: new Date(),
      };

      this.memoryAttendance.set(recordKey, attendanceData);
      savedList.push(attendanceData);
    }

    logger.info(`Class attendance saved for ${savedList.length} students on ${dateStr} (Class: ${classId}, Section: ${sectionId})`);
    return {
      success: true,
      savedCount: savedList.length,
      date: dateStr,
    };
  }

  /**
   * Processes Biometric / RFID Fingerprint / Face Device Real-time Webhook Punch
   * Route: POST /api/v1/attendance/device-punch
   */
  async processDevicePunch(tenantId, punchData) {
    const { deviceSn, userDeviceCode, punchTime, punchType = 'CHECK_IN', rawPayload } = punchData;
    const punchDate = new Date(punchTime || Date.now());
    const dateStr = this.formatDateKey(punchDate);

    // 1. Resolve student by RFID Card Tag, Biometric ID, or Student ID code
    const student = await studentRepository.findByDeviceCode(tenantId, userDeviceCode);

    const logEntry = {
      id: `devlog-${Date.now()}`,
      tenantId,
      deviceSn: deviceSn || 'DEFAULT_DEVICE',
      userDeviceCode: String(userDeviceCode),
      punchTime: punchDate,
      punchType,
      rawPayload,
      studentId: student ? student.id : null,
      isProcessed: true,
      processStatus: student ? 'MATCHED' : 'STUDENT_NOT_FOUND',
      createdAt: new Date(),
    };

    this.memoryDeviceLogs.unshift(logEntry);

    if (!student) {
      // Step 28: Check if punch belongs to a Teaching or Non-Teaching Staff Member
      try {
        const _hrRepo_mod = require('./hr.repository');

        const hrRepo = _hrRepo_mod?.default || _hrRepo_mod;
        const staff = await hrRepo.findByDeviceCode(tenantId, userDeviceCode);
        if (staff) {
          logEntry.staffId = staff.id;
          logEntry.processStatus = 'MATCHED_STAFF';
          const staffAtt = await hrRepo.logDevicePunch(tenantId, staff.id, punchDate, 'BIOMETRIC_FINGERPRINT', deviceSn);
          return {
            success: true,
            matched: true,
            isStaff: true,
            message: `Staff punch processed for ${staff.fullName} (${staff.employeeId})`,
            staff: {
              id: staff.id,
              employeeId: staff.employeeId,
              fullName: staff.fullName,
              designation: staff.designation,
            },
            attendance: staffAtt,
          };
        }
      } catch (hrErr) {
        logger.debug('[AttendanceRepo] Staff device punch lookup error:', hrErr.message);
      }

      logger.warn(`Device punch received for unregistered student/card code: ${userDeviceCode} on device ${deviceSn}`);
      return {
        success: false,
        matched: false,
        message: `No student or staff mapped to device credential '${userDeviceCode}'. Device log captured for administrator review.`,
        deviceLogId: logEntry.id,
      };
    }

    // 2. Cooldown check: prevent duplicate punch within 5 minutes
    const recordKey = `${tenantId}_${dateStr}_${student.id}`;
    const existingRecord = this.memoryAttendance.get(recordKey);

    if (existingRecord && existingRecord.inTime) {
      const diffMs = Math.abs(punchDate - new Date(existingRecord.inTime));
      if (diffMs < 5 * 60 * 1000) {
        // Less than 5 minutes since last punch
        logEntry.processStatus = 'DUPLICATE';
        return {
          success: true,
          matched: true,
          isDuplicate: true,
          message: 'Punch already recorded within 5 minutes cooldown window.',
          student: {
            id: student.id,
            studentIdCode: student.studentIdCode,
            fullName: student.user.fullName,
          },
          status: existingRecord.status,
          inTime: existingRecord.inTime,
        };
      }
    }

    // 3. Determine status (PRESENT vs LATE)
    // Threshold: standard morning punch after 08:30 AM is LATE
    const punchHour = punchDate.getHours();
    const punchMin = punchDate.getMinutes();
    const isLate = punchHour > 8 || (punchHour === 8 && punchMin > 30);
    const status = isLate ? 'LATE' : 'PRESENT';

    const activeEnrollment = student.enrollments && student.enrollments[0];
    const classId = activeEnrollment ? activeEnrollment.classId : 'c-01';
    const sectionId = activeEnrollment ? activeEnrollment.sectionId : 'sec-01';

    const attendanceRecord = {
      id: `att-${Date.now()}`,
      tenantId,
      studentId: student.id,
      classId,
      sectionId,
      date: dateStr,
      status,
      method: punchData.method || 'RFID_CARD',
      inTime: punchDate,
      remarks: `Device Punch from ${deviceSn || 'Hardware Scanner'} at ${punchDate.toLocaleTimeString()}`,
      deviceLogId: logEntry.id,
      updatedAt: new Date(),
    };

    this.memoryAttendance.set(recordKey, attendanceRecord);

    logger.info(`Biometric attendance marked for student ${student.studentIdCode} (${student.user.fullName}) - Status: ${status}`);

    return {
      success: true,
      matched: true,
      isDuplicate: false,
      message: `Attendance marked successfully: ${status}`,
      student: {
        id: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user.fullName,
        className: activeEnrollment ? activeEnrollment.className : 'Class',
        sectionName: activeEnrollment ? activeEnrollment.sectionName : 'Section',
        rollNumber: activeEnrollment ? activeEnrollment.rollNumber : 1,
      },
      status,
      inTime: punchDate,
      deviceLogId: logEntry.id,
    };
  }

  /**
   * Retrieves overall tenant attendance stats for dashboard
   */
  async getTenantAttendanceOverview(tenantId, dateInput) {
    const dateStr = this.formatDateKey(dateInput);
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;

    for (const [key, record] of this.memoryAttendance.entries()) {
      if (key.startsWith(`${tenantId}_${dateStr}`)) {
        if (record.status === 'PRESENT') present++;
        else if (record.status === 'ABSENT') absent++;
        else if (record.status === 'LATE') late++;
        else if (record.status === 'LEAVE' || record.status === 'HALF_DAY') leave++;
      }
    }

    const total = present + absent + late + leave;
    const rate = total > 0 ? Number((((present + late) / total) * 100).toFixed(1)) : 0;

    return {
      date: dateStr,
      totalRecorded: total,
      present,
      absent,
      late,
      leave,
      attendanceRate: rate,
      isAttendanceTaken: total > 0,
    };
  }

  /**
   * Retrieves last N days daily attendance trend for chart visualization
   */
  async getTenantAttendanceTrend(tenantId, days = 7) {
    const trend = [];
    const dayNamesBn = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
    const dayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = this.formatDateKey(d);
      const dayIdx = d.getDay();

      let present = 0;
      let absent = 0;
      let late = 0;
      let leave = 0;

      for (const [key, record] of this.memoryAttendance.entries()) {
        if (key.startsWith(`${tenantId}_${dateStr}`)) {
          if (record.status === 'PRESENT') present++;
          else if (record.status === 'ABSENT') absent++;
          else if (record.status === 'LATE') late++;
          else if (record.status === 'LEAVE' || record.status === 'HALF_DAY') leave++;
        }
      }

      const total = present + absent + late + leave;
      const rate = total > 0 ? Number((((present + late) / total) * 100).toFixed(1)) : 0;

      trend.push({
        date: dateStr,
        labelBn: dayNamesBn[dayIdx],
        labelEn: dayNamesEn[dayIdx],
        dayOfWeek: dayIdx,
        present,
        absent,
        late,
        leave,
        total,
        rate,
      });
    }

    return trend;
  }
}

export default new AttendanceRepository();
