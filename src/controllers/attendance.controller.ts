/**
 * Attendance Controller
 * Coordinates class attendance sheets, Alpine.js speed toggles,
 * and handles real-time RFID / Biometric device punch webhooks.
 */

const _attendanceService_mod = require('../services/attendance.service');


const attendanceService = _attendanceService_mod?.default || _attendanceService_mod;
const _academicService_mod = require('../services/academic.service');

const academicService = _academicService_mod?.default || _academicService_mod;
const _eventDispatcher_mod = require('../services/eventDispatcher');

const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
const _shiftEngine_mod = require('../services/shiftEngine.service');

const shiftEngine = _shiftEngine_mod?.default || _shiftEngine_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const { resolveStudentRecipientPhone, isValidBdPhoneNumber } = require('../utils/phoneFormatter');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class AttendanceController {
  /**
   * Render Class Attendance Sheet UI
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const date = req.query.date || new Date().toISOString().split('T')[0];
      const academicData = await academicService.getDashboardData(tenant.id, tenant.instituteType);

      const classes = academicData.classes || [];
      const defaultClassId = classes[0] ? classes[0].id : null;
      const classId = req.query.classId || defaultClassId;
      const sectionId = req.query.sectionId || null;

      let sheet = { students: [], totalStudents: 0 };
      if (classId) {
        sheet = await attendanceService.getClassAttendanceSheet(tenant, { classId, sectionId, date });
      }

      res.render('attendance/index', {
        layout: 'layouts/main',
        title: `${res.locals.__('nav.attendance')} - ${tenant.name}`,
        date,
        selectedClassId: classId,
        selectedSectionId: sectionId,
        filterStatus: req.query.status || null,
        classes,
        sheet,
      });
    } catch (error) {
      logger.error('Error loading attendance sheet:', error);
      next(error);
    }
  }

  /**
   * Save manual attendance sheet submission
   */
  async save(req, res, next) {
    try {
      const tenant = req.tenant;
      const { classId, sectionId, date, records } = req.body;

      const result = await attendanceService.submitAttendance(tenant, {
        classId,
        sectionId,
        date,
        records,
        recordedBy: req.user?.fullName || 'Teacher',
      });

      // Dispatches student.absent events for parents and n8n automations
      if (Array.isArray(records)) {
        for (const rec of records) {
          if (rec.status === 'ABSENT') {
            let guardianPhone = rec.guardianPhone;
            if (!guardianPhone || !isValidBdPhoneNumber(guardianPhone)) {
              try {
                const student = await studentRepository.findByIdWithDetails(tenant.id, rec.studentId);
                guardianPhone = resolveStudentRecipientPhone(student, { target: 'GUARDIAN' });
              } catch (e) {
                logger.warn(`Could not resolve guardian phone for absent student ${rec.studentId}:`, e.message);
              }
            }

            eventDispatcher.dispatch('student.absent', tenant.id, {
              studentId: rec.studentId,
              studentName: rec.studentName || 'শিক্ষার্থী',
              roll: rec.rollNumber || '—',
              date: date || new Date().toISOString().split('T')[0],
              guardianPhone: guardianPhone || null,
            });
          }
        }
      }

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, message: 'Attendance recorded successfully', result });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'দৈনিক হাজিরা সফলভাবে সংরক্ষিত হয়েছে!',
      };

      res.redirect(`/attendance?classId=${classId}&sectionId=${sectionId || ''}&date=${date}`);
    } catch (error) {
      logger.error('Error saving attendance:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  /**
   * Biometric / RFID Hardware Webhook Punch Endpoint
   * Route: POST /api/v1/attendance/device-punch
   *
   * Real-time listener for biometric terminals, face recognition, and RFID gates.
   */
  async devicePunchWebhook(req, res, next) {
    try {
      const payload = req.body;
      const tenantHeaderId = req.headers['x-tenant-id'] || null;

      logger.info('Received device punch webhook payload:', {
        count: Array.isArray(payload) ? payload.length : 1,
        headers: req.headers['user-agent'],
      });

      const response = await attendanceService.processDevicePunchWebhook(payload, tenantHeaderId);

      return res.status(200).json({
        success: true,
        message: 'Device punch logs processed successfully',
        timestamp: new Date().toISOString(),
        ...response,
      });
    } catch (error) {
      logger.error('Hardware device punch webhook error:', error);
      return res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * Universal Biometric / RFID Device Punch Endpoint (Unauth — verified via device_sn / api_key)
   * Route: POST /api/biometric/punch
   *
   * Accepts JSON payload:
   * { device_sn, api_key, biometric_user_id, punch_time, punch_type }
   * punch_type: CHECK_IN | CHECK_OUT
   *
   * Device registry validates api_secret_key against stored secret.
   * biometric_user_id mapped to Student (biometricId) or StaffMember (deviceCode).
   * Smart shift-aware processing: 1st punch → CHECK_IN, 2nd → CHECK_OUT.
   * Calculates LATE / EARLY_LEAVE / Overtime against tenant shift config.
   */
  async universalPunchWebhook(req, res, next) {
    try {
      const { device_sn, api_key, biometric_user_id, punch_time, punch_type } = req.body || {};

      if (!device_sn || !api_key || !biometric_user_id || !punch_time) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: device_sn, api_key, biometric_user_id, punch_time',
        });
      }

      const punchResult = await shiftEngine.processUniversalPunch({
        deviceSn: device_sn,
        apiKey: api_key,
        biometricUserId: biometric_user_id,
        punchTime: punch_time,
        punchType: punch_type || 'CHECK_IN',
      });

      return res.status(200).json({
        success: punchResult.success,
        message: punchResult.message || 'Punch processed',
        status: punchResult.status || 'PRESENT',
        checkInTime: punchResult.checkInTime,
        checkOutTime: punchResult.checkOutTime,
        lateMinutes: punchResult.lateMinutes,
        earlyLeaveMinutes: punchResult.earlyLeaveMinutes,
        overtimeMinutes: punchResult.overtimeMinutes,
        tenantId: punchResult.tenantId,
        userType: punchResult.userType,
        userName: punchResult.userName,
      });
    } catch (error) {
      logger.error('Universal biometric punch webhook error:', error);
      return res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * ZKTeco ADMS / iClock Protocol Support
   *
   * Endpoint A: GET /iclock/cdata?SN=<device_serial>
   * Returns plain text "OK" so ZKTeco machines can query device config.
   * The SN query param is used to look up the device; response body is intentionally minimal.
   *
   * Endpoint B: POST /iclock/getrequest
   * Accepts form-encoded or JSON body with tab-separated ATTLOG lines:
   *   PIN\tDateTime\tStatus
   * Standard ZKTeco format: PIN followed by DateTime (YYYY-MM-DD HH:MM:SS) and Status (0=Check In, 1=Check Out)
   * Responds with plain text "OK" so the machine can natively sync without middleware.
   */
  async iclockCdata(req, res, next) {
    try {
      const { SN } = req.query;
      if (!SN) {
        return res.status(400).send('SN parameter required');
      }
      // Look up device; respond OK regardless — ZKTeco machines just need the handshake
      const device = await shiftEngine.findDeviceBySerial(undefined, SN);
      // Even if not found, respond OK so the machine's native sync proceeds
      res.type('text/plain').send('OK');
    } catch (error) {
      logger.error('ZKTeco cdata endpoint error:', error);
      res.type('text/plain').send('OK');
    }
  }

  async iclockGetRequest(req, res, next) {
    try {
      // Accept both JSON and form-encoded bodies
      let body = req.body || {};
      if (typeof body === 'string') {
        // Try to parse as tab-separated ATTLOG lines
        const lines = body.trim().split('\n').filter(l => l.trim());
        // Process each line: PIN\tDateTime\tStatus
        for (const line of lines) {
          const parts = line.split('\t');
          if (parts.length >= 3) {
            const [pin, dateTimeStr, statusCode] = parts;
            const punchTime = new Date(dateTimeStr);
            if (!isNaN(punchTime)) {
              // Determine punch type from status
              const punchType = statusCode === '0' || statusCode === '1' ? (statusCode === '0' ? 'CHECK_IN' : 'CHECK_OUT') : 'CHECK_IN';

              // Process punch — we need device_sn and api_key; if not provided, attempt lookup
              const deviceSn = req.query.device_sn || body?.device_sn;
              const apiKey = req.query.api_key || body?.api_key;

              if (deviceSn && apiKey) {
                await shiftEngine.processUniversalPunch({
                  deviceSn,
                  apiKey,
                  biometricUserId: pin,
                  punchTime,
                  punchType,
                });
              } else {
                logger.debug(`ZKTeco ATTLOG line received but no device credentials: ${line}`);
              }
            }
          }
        }
      }
      res.type('text/plain').send('OK');
    } catch (error) {
      logger.error('ZKTeco getrequest endpoint error:', error);
      res.type('text/plain').send('OK');
    }
  }
}

export default new AttendanceController();
