/**
 * Shift & Biometric Device Administration Controller
 * Pages:  GET  /admin/attendance/shifts
 *         GET  /admin/attendance/devices
 * APIs:   CRUD for AttendanceShift + BiometricDevice, assignments,
 *         device setup card data, and live punch simulation.
 */

const _shiftEngine_mod = require('../services/shiftEngine.service');


const shiftEngine = _shiftEngine_mod?.default || _shiftEngine_mod;
const _academicService_mod = require('../services/academic.service');

const academicService = _academicService_mod?.default || _academicService_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _hrRepository_mod = require('../repositories/hr.repository');

const hrRepository = _hrRepository_mod?.default || _hrRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

function wantsJson(req) {
  if (req.query.format === 'json' || req.xhr) return true;
  const accept = req.headers.accept || '';
  return accept.includes('application/json') && !accept.includes('text/html');
}

function toBool(v, fb) {
  if (v === undefined || v === null || v === '') return fb;
  return v === true || v === 'true' || v === 'on' || v === '1' || v === 1;
}

function toInt(v, fb) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fb : n;
}

function normalizeShiftBody(body, tenantId, existingId) {
  const parseJsonArray = (v) => {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string' && v.trim()) {
      try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch (e) { return v.split(',').map(s => s.trim()).filter(Boolean); }
    }
    return [];
  };
  return {
    id: existingId || body.id || undefined,
    tenantId,
    nameEn: body.nameEn,
    nameBn: body.nameBn || null,
    applicableTo: body.applicableTo || 'BOTH',
    assignedClassIds: parseJsonArray(body.assignedClassIds),
    assignedSectionIds: parseJsonArray(body.assignedSectionIds),
    assignedDepartments: parseJsonArray(body.assignedDepartments),
    assignedStaffIds: parseJsonArray(body.assignedStaffIds),
    startTime: body.startTime,
    endTime: body.endTime,
    checkInWindowStart: body.checkInWindowStart || null,
    lateGraceMinutes: toInt(body.lateGraceMinutes, 15),
    halfDayCutoffTime: body.halfDayCutoffTime || null,
    earlyLeaveGraceMinutes: toInt(body.earlyLeaveGraceMinutes, 15),
    overtimeStartAfterMinutes: toInt(body.overtimeStartAfterMinutes, 30),
    punchDebounceMinutes: toInt(body.punchDebounceMinutes, 5),
    weekendDays: parseJsonArray(body.weekendDays).length ? parseJsonArray(body.weekendDays).map(d => String(d).toUpperCase()) : ['FRIDAY'],
    holidayCalendarSync: toBool(body.holidayCalendarSync, false),
    isDefault: toBool(body.isDefault, false),
    isActive: toBool(body.isActive, true),
  };
}

class ShiftAdminController {
  async shiftsPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const [shiftsRaw, assignments, academicData, studentsRes, staffList] = await Promise.all([
        shiftEngine.listShifts(tenant.id),
        shiftEngine.listAssignments(tenant.id).catch(() => []),
        academicService.getDashboardData(tenant.id, tenant.instituteType).catch(() => ({ classes: [] })),
        studentRepository.findStudents(tenant.id, { limit: 200 }).catch(() => ({ students: [] })),
        hrRepository.listStaff(tenant.id).catch(() => []),
      ]);
      const students = studentsRes.students || studentsRes || [];
      const shifts = (shiftsRaw || []).map(s => ({ ...s, preview: shiftEngine.previewShiftRules(s) }));

      if (wantsJson(req)) return res.json({ success: true, shifts, assignments });
      return res.render('admin/attendance/shifts', {
        layout: 'layouts/main',
        title: `শিফট ও টাইম ইঞ্জিন - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'attendance-shifts',
        tenant,
        shifts,
        assignments: assignments || [],
        classes: academicData.classes || [],
        students: students.map(s => ({ id: s.id, name: s.user?.fullName || s.fullName || s.studentIdCode, code: s.studentIdCode, biometricId: s.biometricId || s.rfidCardNumber || '' })),
        staff: (Array.isArray(staffList) ? staffList : []).map(s => ({ id: s.id, name: s.fullName, code: s.employeeId, department: s.department || '', deviceCode: s.deviceCode || '' })),
      });
    } catch (err) {
      logger.error('Error loading shifts page:', err);
      next(err);
    }
  }

  async devicesPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const devices = await shiftEngine.listDevices(tenant.id, false);
      const baseUrl = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
      const setup = {
        universalWebhook: `${baseUrl}/api/v1/biometric/punch`,
        zktecoCdata: `${baseUrl}/iclock/cdata`,
        zktecoGetRequest: `${baseUrl}/iclock/getrequest`,
        samplePayload: {
          device_sn: '<DEVICE_SERIAL>',
          api_key: '<API_SECRET_KEY>',
          biometric_user_id: '<STU-/STF-CODE>',
          punch_time: '2026-01-01T08:10:00',
          punch_type: 'CHECK_IN',
        },
        zktecoAdmsUrl: `${baseUrl}/iclock/`,
      };
      const recentLogs = (shiftEngine.memoryPunchLogs || []).filter(l => l.tenantId === tenant.id).slice(0, 20);

      if (wantsJson(req)) return res.json({ success: true, devices, setup, recentLogs });
      return res.render('admin/attendance/devices', {
        layout: 'layouts/main',
        title: `বায়োমেট্রিক ডিভাইস - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'attendance-devices',
        tenant,
        devices,
        setup,
        recentLogs,
      });
    } catch (err) {
      logger.error('Error loading devices page:', err);
      next(err);
    }
  }

  async createShift(req, res) {
    try {
      if (!req.body.nameEn || !req.body.startTime || !req.body.endTime) {
        return res.status(400).json({ success: false, message: 'Shift name, start time and end time are required.' });
      }
      const shift = await shiftEngine.createShift(normalizeShiftBody(req.body, req.tenant.id));
      return res.json({ success: true, shift: { ...shift, preview: shiftEngine.previewShiftRules(shift) }, message: 'শিফট সফলভাবে তৈরি হয়েছে!' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async updateShift(req, res) {
    try {
      const id = req.params.id;
      const existing = await shiftEngine.findShift(req.tenant.id, id);
      if (!existing) return res.status(404).json({ success: false, message: 'Shift not found.' });
      const shift = await shiftEngine.createShift(normalizeShiftBody(req.body, req.tenant.id, id));
      return res.json({ success: true, shift: { ...shift, preview: shiftEngine.previewShiftRules(shift) }, message: 'শিফট আপডেট হয়েছে!' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async deleteShift(req, res) {
    try {
      const ok = await shiftEngine.deleteShift(req.tenant.id, req.params.id);
      return res.json({ success: ok, message: ok ? 'শিফট মুছে ফেলা হয়েছে।' : 'Shift not found.' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async createAssignment(req, res) {
    try {
      const tenantId = req.tenant.id;
      const { shiftId, studentId, staffId, classId, sectionId, department } = req.body;
      if (!shiftId) return res.status(400).json({ success: false, message: 'shiftId is required.' });
      const assignment = await shiftEngine.updateShiftAssignment({ tenantId, shiftId, studentId, staffId, classId, sectionId, department });
      return res.json({ success: true, assignment, message: 'শিফট অ্যাসাইনমেন্ট সংরক্ষিত হয়েছে!' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async deleteAssignment(req, res) {
    try {
      const ok = await shiftEngine.deleteAssignment(req.tenant.id, req.params.id);
      return res.json({ success: ok, message: ok ? 'অ্যাসাইনমেন্ট সরানো হয়েছে।' : 'Assignment not found.' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async createDevice(req, res) {
    try {
      const tenantId = req.tenant.id;
      const { deviceName, deviceSerialNumber, deviceType, apiSecretKey, locationLabel, extraConfigJson } = req.body;
      if (!deviceSerialNumber) return res.status(400).json({ success: false, message: 'Device serial number is required.' });
      const existing = await shiftEngine.findDeviceBySerial(tenantId, deviceSerialNumber);
      if (existing && existing.tenantId !== tenantId) {
        return res.status(409).json({ success: false, message: 'This serial number is already registered to another institute.' });
      }
      const device = await shiftEngine.createDevice({
        tenantId, deviceName, deviceSerialNumber,
        deviceType: deviceType || 'GENERIC_WEBHOOK',
        apiSecretKey: apiSecretKey || undefined,
        locationLabel: locationLabel || null,
        extraConfigJson: extraConfigJson || null,
        isActive: toBool(req.body.isActive, true),
      });
      return res.json({ success: true, device, message: 'ডিভাইস সফলভাবে রেজিস্টার হয়েছে!' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async updateDevice(req, res) {
    try {
      const tenantId = req.tenant.id;
      const device = await shiftEngine.findDeviceBySerial(tenantId, req.params.id).catch(() => null);
      const list = await shiftEngine.listDevices(tenantId, false);
      const target = device || list.find(d => d.id === req.params.id);
      if (!target) return res.status(404).json({ success: false, message: 'Device not found.' });
      const updated = await shiftEngine.createDevice({
        tenantId,
        deviceName: req.body.deviceName ?? target.deviceName,
        deviceSerialNumber: target.deviceSerialNumber,
        deviceType: req.body.deviceType ?? target.deviceType,
        apiSecretKey: req.body.apiSecretKey ?? target.apiSecretKey,
        locationLabel: req.body.locationLabel ?? target.locationLabel,
        extraConfigJson: req.body.extraConfigJson ?? target.extraConfigJson,
        isActive: req.body.isActive !== undefined ? toBool(req.body.isActive, true) : target.isActive,
      });
      return res.json({ success: true, device: updated, message: 'ডিভাইস আপডেট হয়েছে!' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async deleteDevice(req, res) {
    try {
      const ok = await shiftEngine.deleteDevice(req.tenant.id, req.params.id);
      return res.json({ success: ok, message: ok ? 'ডিভাইস মুছে ফেলা হয়েছে।' : 'Device not found.' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async toggleDevice(req, res) {
    try {
      const isActive = toBool(req.body.isActive, true);
      const device = await shiftEngine.setDeviceActive(req.tenant.id, req.params.id, isActive);
      if (!device) return res.status(404).json({ success: false, message: 'Device not found.' });
      return res.json({ success: true, device, message: isActive ? 'ডিভাইস সক্রিয় করা হয়েছে।' : 'ডিভাইস নিষ্ক্রিয় করা হয়েছে।' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async regenerateSecret(req, res) {
    try {
      const device = await shiftEngine.regenerateDeviceSecret(req.tenant.id, req.params.id);
      if (!device) return res.status(404).json({ success: false, message: 'Device not found.' });
      return res.json({ success: true, device, message: 'নতুন API সিক্রেট তৈরি হয়েছে!' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async simulatePunch(req, res) {
    try {
      const tenantId = req.tenant.id;
      const { deviceSerialNumber, apiSecretKey, biometricUserId, punchTime, punchType } = req.body;
      if (!biometricUserId) return res.status(400).json({ success: false, message: 'biometricUserId is required.' });

      let deviceSn = deviceSerialNumber;
      let apiKey = apiSecretKey;
      if (!deviceSn || !apiKey) {
        const devices = await shiftEngine.listDevices(tenantId, true);
        const first = devices[0];
        if (first) { deviceSn = deviceSn || first.deviceSerialNumber; apiKey = apiKey || first.apiSecretKey; }
      }
      const result = await shiftEngine.processUniversalPunch({
        deviceSn: deviceSn || 'SIMULATOR',
        apiKey,
        biometricUserId,
        punchTime: punchTime ? new Date(punchTime) : new Date(),
        punchType: punchType || 'CHECK_IN',
      });
      return res.json({ success: result.success, ...result, simulated: true });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  async recentLogs(req, res) {
    try {
      const logs = (shiftEngine.memoryPunchLogs || []).filter(l => l.tenantId === req.tenant.id).slice(0, 50);
      return res.json({ success: true, logs });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }
}

export default new ShiftAdminController();