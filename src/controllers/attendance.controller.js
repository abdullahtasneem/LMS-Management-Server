/**
 * Attendance Controller
 * Coordinates class attendance sheets, Alpine.js speed toggles,
 * and handles real-time RFID / Biometric device punch webhooks.
 */

const attendanceService = require('../services/attendance.service');
const academicService = require('../services/academic.service');
const eventDispatcher = require('../services/eventDispatcher');
const studentRepository = require('../repositories/student.repository');
const { resolveStudentRecipientPhone, isValidBdPhoneNumber } = require('../utils/phoneFormatter');
const logger = require('../utils/logger');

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
   * Attendance statistics overview API
   */
  async overview(req, res, next) {
    try {
      const tenantId = req.tenantId;
      const date = req.query.date || new Date().toISOString().split('T')[0];
      const stats = await attendanceService.getTenantAttendanceOverview(tenantId, date);
      res.json({ success: true, date, stats });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AttendanceController();
