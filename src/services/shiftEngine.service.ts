/**
 * Shift Engine — Dynamic Shift/Session Time Manager & Biometric Device Registry
 *
 * Per `tenant_id`, configurable by Institute Admins.
 * Live Punch Processing: Check-In, Check-Out, Late, Early Leave, Overtime.
 *
 * DB_DISABLED=true mode: uses in-memory Maps (same pattern as other repos).
 * Production DB mode: uses Prisma attendanceShift / biometricDevice models.
 */

const { prisma } = require('../config/database');
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _hrRepository_mod = require('../repositories/hr.repository');

const hrRepository = _hrRepository_mod?.default || _hrRepository_mod;
const _attendanceRepository_mod = require('../repositories/attendance.repository');

const attendanceRepository = _attendanceRepository_mod?.default || _attendanceRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

function isDbDisabled() {
  return process.env.DB_DISABLED === 'true' || !prisma;
}

// In-memory fallback stores
const memoryShifts = new Map(); // tenantId -> Map(shiftId -> shiftObj)
const memoryDevices = new Map(); // tenantId -> Map(serial -> deviceObj)
const memoryAssignments = new Map(); // tenantId -> Map(id -> assignmentObj)
const memoryPunchLogs = []; // recent punch log entries (audit)

function getShiftsMap(tenantId) {
  if (!memoryShifts.has(tenantId)) memoryShifts.set(tenantId, new Map());
  return memoryShifts.get(tenantId);
}
function getDevicesMap(tenantId) {
  if (!memoryDevices.has(tenantId)) memoryDevices.set(tenantId, new Map());
  return memoryDevices.get(tenantId);
}
function getAssignmentsMap(tenantId) {
  if (!memoryAssignments.has(tenantId)) memoryAssignments.set(tenantId, new Map());
  return memoryAssignments.get(tenantId);
}

// Seed a default morning shift for demo tenant
function seedDefaults() {
  try {
    const shifts = getShiftsMap('ten-school-001');
    if (!shifts.has('shift-default-morning')) {
      shifts.set('shift-default-morning', {
        id: 'shift-default-morning',
        tenantId: 'ten-school-001',
        nameEn: 'Morning Shift',
        nameBn: 'প্রভাতী শাখা',
        applicableTo: 'BOTH',
        assignedClassIds: [],
        assignedSectionIds: [],
        assignedDepartments: [],
        assignedStaffIds: [],
        startTime: '08:00',
        endTime: '13:30',
        checkInWindowStart: '06:30',
        lateGraceMinutes: 15,
        halfDayCutoffTime: '10:00',
        earlyLeaveGraceMinutes: 15,
        overtimeStartAfterMinutes: 30,
        punchDebounceMinutes: 5,
        weekendDays: ['FRIDAY', 'SATURDAY'],
        holidayCalendarSync: false,
        isDefault: true,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  } catch (e) {
    logger.debug('[ShiftEngine] seedDefaults:', e.message);
  }
}
seedDefaults();

// ─────────────────────────────────────────────────────────────────────────────
// Shift Resolution
// ─────────────────────────────────────────────────────────────────────────────

async function resolveShiftForDay(tenantId, dayOfWeek, userContext = {}) {
  const { studentId, staffId, classId, sectionId, department } = userContext;

  let candidates = [];

  if (!isDbDisabled()) {
    try {
      const assignments = await prisma.attendanceShiftAssignment.findMany({
        where: { tenantId },
        include: { shift: true },
      });
      candidates = assignments.map(a => a.shift).filter(Boolean);
    } catch (e) {
      logger.debug('[ShiftEngine] prisma assignments fetch failed:', e.message);
    }
  }

  if (!candidates.length) {
    // Fall back to in-memory assignments
    const assignMap = getAssignmentsMap(tenantId);
    for (const a of assignMap.values()) {
      if (
        (studentId && a.studentId === studentId) ||
        (staffId && a.staffId === staffId) ||
        (classId && a.classId === classId) ||
        (sectionId && a.sectionId === sectionId) ||
        (department && a.department === department)
      ) {
        const shift = getShiftsMap(tenantId).get(a.shiftId);
        if (shift) candidates.push(shift);
      }
    }
    // Include default shifts when no specific assignment matched
    if (!candidates.length) {
      for (const s of getShiftsMap(tenantId).values()) {
        if (s.isActive) candidates.push(s);
      }
    }
  }

  if (!candidates.length) return null;

  // Filter out shifts where today is a weekend day
  const dowUpper = String(dayOfWeek || '').toUpperCase();
  const filtered = candidates.filter(s => {
    if (!s.weekendDays || !Array.isArray(s.weekendDays)) return true;
    const weekends = s.weekendDays.map(d => String(d).toUpperCase());
    return !weekends.includes(dowUpper);
  });

  const pool = filtered.length ? filtered : candidates;
  const def = pool.find(s => s.isDefault);
  return def || pool[0] || null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Punch Rule Evaluation (pure function — testable without DB)
// ─────────────────────────────────────────────────────────────────────────────

function processPunchAgainstShift(punchTime, shiftConfig) {
  const pt = punchTime instanceof Date ? punchTime : new Date(punchTime);
  const punchMins = pt.getHours() * 60 + pt.getMinutes();

  if (!shiftConfig) {
    const hour = pt.getHours();
    const min = pt.getMinutes();
    const isLate = hour > 8 || (hour === 8 && min > 30);
    return {
      status: isLate ? 'LATE' : 'PRESENT',
      checkInTime: pt,
      lateMinutes: isLate ? Math.max(0, (hour - 8) * 60 + min - 30) : 0,
      earlyLeaveMinutes: 0,
      overtimeMinutes: 0,
      workMinutes: 0,
      isBeyondWindow: false,
    };
  }

  const [sh, sm] = String(shiftConfig.startTime || '08:00').split(':').map(Number);
  const startMins = (sh || 0) * 60 + (sm || 0);
  const lateThreshold = startMins + (shiftConfig.lateGraceMinutes ?? 15);
  const isLate = punchMins > lateThreshold;
  const lateMinutes = isLate ? punchMins - lateThreshold : 0;

  let isBeyondWindow = false;
  if (shiftConfig.checkInWindowStart) {
    const [wh, wm] = String(shiftConfig.checkInWindowStart).split(':').map(Number);
    const windowStart = (wh || 0) * 60 + (wm || 0);
    isBeyondWindow = punchMins < windowStart;
  }

  let status = 'PRESENT';
  if (isLate) {
    status = 'LATE';
    if (shiftConfig.halfDayCutoffTime) {
      const [hh, hm] = String(shiftConfig.halfDayCutoffTime).split(':').map(Number);
      const halfCutoff = (hh || 0) * 60 + (hm || 0);
      if (punchMins >= halfCutoff) status = 'HALF_DAY';
    }
  }

  return {
    status,
    checkInTime: pt,
    lateMinutes,
    earlyLeaveMinutes: 0,
    overtimeMinutes: 0,
    workMinutes: Math.max(0, punchMins - startMins),
    isBeyondWindow,
  };
}

function computeCheckoutOutcome(checkInTime, checkOutTime, shiftConfig) {
  if (!shiftConfig) return { earlyLeaveMinutes: 0, overtimeMinutes: 0, workMinutes: 0 };
  const co = checkOutTime instanceof Date ? checkOutTime : new Date(checkOutTime);
  const ci = checkInTime instanceof Date ? checkInTime : new Date(checkInTime);
  const workMinutes = Math.max(0, Math.round((co - ci) / 60000));

  const [eh, em] = String(shiftConfig.endTime || '13:30').split(':').map(Number);
  const endMins = (eh || 0) * 60 + (em || 0);
  const coMins = co.getHours() * 60 + co.getMinutes();
  const earlyThreshold = endMins - (shiftConfig.earlyLeaveGraceMinutes ?? 15);
  const earlyLeaveMinutes = coMins < earlyThreshold ? earlyThreshold - coMins : 0;

  const [sh, sm] = String(shiftConfig.startTime || '08:00').split(':').map(Number);
  const startMins = (sh || 0) * 60 + (sm || 0);
  const overtimeThreshold = startMins + (shiftConfig.overtimeStartAfterMinutes ?? 30);
  const overtimeMinutes = workMinutes > overtimeThreshold ? workMinutes - overtimeThreshold : 0;

  return { earlyLeaveMinutes, overtimeMinutes, workMinutes };
}

// ─────────────────────────────────────────────────────────────────────────────
// Device Registry
// ─────────────────────────────────────────────────────────────────────────────

async function findDeviceBySerial(tenantId, serialNumber) {
  if (!serialNumber) return null;
  if (!isDbDisabled()) {
    try {
      const d = await prisma.biometricDevice.findFirst({ where: { deviceSerialNumber: serialNumber, ...(tenantId ? { tenantId } : {}) } });
      if (d) return d;
    } catch (e) { /* fall through */ }
  }
  if (tenantId) {
    const m = getDevicesMap(tenantId);
    return m.get(serialNumber) || null;
  }
  // Global scan
  for (const map of memoryDevices.values()) {
    if (map.has(serialNumber)) return map.get(serialNumber);
  }
  return null;
}

async function findDeviceAndCheckSecret(tenantId, serialNumber, apiSecretKey) {
  const device = await findDeviceBySerial(tenantId, serialNumber);
  if (!device) return { success: false, message: 'Device not registered' };
  if (!apiSecretKey || device.apiSecretKey !== apiSecretKey) return { success: false, message: 'Invalid API secret' };
  if (device.isActive === false) return { success: false, message: 'Device deactivated' };
  return { success: true, device };
}

async function createDevice(data) {
  const tenantId = data.tenantId;
  const device = {
    id: data.id || `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tenantId,
    deviceName: data.deviceName || 'Biometric Device',
    deviceSerialNumber: data.deviceSerialNumber,
    deviceType: data.deviceType || 'GENERIC_WEBHOOK',
    apiSecretKey: data.apiSecretKey || `rizex-${Math.random().toString(36).slice(2, 10)}`,
    locationLabel: data.locationLabel || null,
    isActive: data.isActive !== false,
    extraConfigJson: data.extraConfigJson || null,
    lastPingAt: null,
    lastPunchAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  if (!isDbDisabled()) {
    try {
      const saved = await prisma.biometricDevice.upsert({
        where: { deviceSerialNumber: device.deviceSerialNumber },
        create: { tenantId, deviceName: device.deviceName, deviceSerialNumber: device.deviceSerialNumber, deviceType: device.deviceType, apiSecretKey: device.apiSecretKey, locationLabel: device.locationLabel, isActive: device.isActive, extraConfigJson: device.extraConfigJson },
        update: { deviceName: device.deviceName, deviceType: device.deviceType, apiSecretKey: device.apiSecretKey, locationLabel: device.locationLabel, isActive: device.isActive, extraConfigJson: device.extraConfigJson },
      });
      const map = getDevicesMap(tenantId);
      map.set(device.deviceSerialNumber, saved);
      return saved;
    } catch (e) {
      logger.debug('[ShiftEngine] prisma device upsert failed, using memory:', e.message);
    }
  }
  getDevicesMap(tenantId).set(device.deviceSerialNumber, device);
  return device;
}

async function listDevices(tenantId, isActiveOnly = true) {
  if (tenantId && !isDbDisabled()) {
    try {
      const rows = await prisma.biometricDevice.findMany({ where: { tenantId, ...(isActiveOnly ? { isActive: true } : {}) } });
      if (rows.length) return rows;
    } catch (e) { /* fall through */ }
  }
  if (!tenantId) {
    const all = [];
    for (const map of memoryDevices.values()) for (const d of map.values()) { if (!isActiveOnly || d.isActive) all.push(d); }
    return all;
  }
  return Array.from(getDevicesMap(tenantId).values()).filter(d => !isActiveOnly || d.isActive);
}

async function listActiveDevices(tenantId) {
  return listDevices(tenantId, true);
}

async function touchDevicePing(device) {
  if (!device) return;
  device.lastPingAt = new Date();
  device.lastPunchAt = new Date();
  device.updatedAt = new Date();
  if (!isDbDisabled()) {
    try {
      await prisma.biometricDevice.update({
        where: { id: device.id },
        data: { lastPingAt: device.lastPingAt, lastPunchAt: device.lastPunchAt },
      });
    } catch (e) { /* memory already updated */ }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Shift CRUD
// ─────────────────────────────────────────────────────────────────────────────

async function findShift(tenantId, shiftId) {
  if (!isDbDisabled()) {
    try {
      const s = await prisma.attendanceShift.findFirst({ where: { id: shiftId, tenantId } });
      if (s) return s;
    } catch (e) { /* fall through */ }
  }
  return getShiftsMap(tenantId).get(shiftId) || null;
}

async function listShifts(tenantId) {
  if (!isDbDisabled()) {
    try {
      const rows = await prisma.attendanceShift.findMany({ where: { tenantId }, orderBy: { createdAt: 'asc' } });
      if (rows.length) return rows;
    } catch (e) { /* fall through */ }
  }
  return Array.from(getShiftsMap(tenantId).values());
}

async function createShift(data) {
  const tenantId = data.tenantId;
  const shift = {
    id: data.id || `shift-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tenantId,
    nameEn: data.nameEn,
    nameBn: data.nameBn || null,
    applicableTo: data.applicableTo || 'BOTH',
    assignedClassIds: data.assignedClassIds || [],
    assignedSectionIds: data.assignedSectionIds || [],
    assignedDepartments: data.assignedDepartments || [],
    assignedStaffIds: data.assignedStaffIds || [],
    startTime: data.startTime,
    endTime: data.endTime,
    checkInWindowStart: data.checkInWindowStart || null,
    lateGraceMinutes: data.lateGraceMinutes ?? 15,
    halfDayCutoffTime: data.halfDayCutoffTime || null,
    earlyLeaveGraceMinutes: data.earlyLeaveGraceMinutes ?? 15,
    overtimeStartAfterMinutes: data.overtimeStartAfterMinutes ?? 30,
    punchDebounceMinutes: data.punchDebounceMinutes ?? 5,
    weekendDays: data.weekendDays || ['FRIDAY'],
    holidayCalendarSync: data.holidayCalendarSync ?? false,
    isDefault: data.isDefault ?? false,
    isActive: data.isActive !== false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // If this shift is the default, clear default flag on siblings
  if (shift.isDefault) {
    for (const s of getShiftsMap(tenantId).values()) s.isDefault = false;
  }

  if (!isDbDisabled()) {
    try {
      const saved = await prisma.attendanceShift.upsert({
        where: { id: shift.id },
        create: shift,
        update: { ...shift, createdAt: undefined },
      });
      getShiftsMap(tenantId).set(shift.id, saved);
      return saved;
    } catch (e) {
      logger.debug('[ShiftEngine] prisma shift upsert failed, using memory:', e.message);
    }
  }
  getShiftsMap(tenantId).set(shift.id, shift);
  return shift;
}

async function updateShiftAssignment(data) {
  const tenantId = data.tenantId;
  const assignment = {
    id: data.id || `asg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tenantId,
    shiftId: data.shiftId,
    studentId: data.studentId || null,
    staffId: data.staffId || null,
    classId: data.classId || null,
    sectionId: data.sectionId || null,
    department: data.department || null,
    createdAt: new Date(),
  };
  if (!isDbDisabled()) {
    try {
      const saved = await prisma.attendanceShiftAssignment.upsert({
        where: { id: assignment.id },
        create: assignment,
        update: { shiftId: assignment.shiftId, studentId: assignment.studentId, staffId: assignment.staffId, classId: assignment.classId, sectionId: assignment.sectionId, department: assignment.department },
      });
      getAssignmentsMap(tenantId).set(assignment.id, saved);
      return saved;
    } catch (e) {
      logger.debug('[ShiftEngine] prisma assignment upsert failed, using memory:', e.message);
    }
  }
  getAssignmentsMap(tenantId).set(assignment.id, assignment);
  return assignment;
}

// ─────────────────────────────────────────────────────────────────────────────
// Universal Punch Processor
// ─────────────────────────────────────────────────────────────────────────────

async function resolveTenantFromUser(userId) {
  if (!userId) return null;
  try {
    const student = await studentRepository.findByDeviceCode(undefined, userId).catch(() => null);
    if (student && student.tenantId) return student.tenantId;
  } catch (e) { /* ignore */ }
  try {
    const staff = await hrRepository.findByDeviceCode(undefined, userId).catch(() => null);
    if (staff && staff.tenantId) return staff.tenantId;
  } catch (e) { /* ignore */ }
  // Scan memory students/staff directly
  try {
    const students = studentRepository.memoryStudents || [];
    const s = students.find(x => x.rfidCardNumber === userId || x.biometricId === userId || x.studentIdCode === userId);
    if (s) return s.tenantId;
  } catch (e) { /* ignore */ }
  try {
    const staffList = hrRepository.memoryStaff || [];
    const st = staffList.find(x => x.deviceCode === userId || x.employeeId === userId);
    if (st) return st.tenantId;
  } catch (e) { /* ignore */ }
  // Last resort: first tenant with a registered device for this serial
  return null;
}

function getDayName(date) {
  const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  return days[date.getDay()];
}

async function processUniversalPunch({ deviceSn, apiKey, biometricUserId, punchTime, punchType }) {
  const punchDate = punchTime ? (punchTime instanceof Date ? punchTime : new Date(punchTime)) : new Date();
  const safePunchType = (punchType || 'CHECK_IN').toUpperCase();

  // 1. Verify device (when apiKey supplied, it must match; when a device exists in registry)
  const deviceCheck = apiKey ? await findDeviceAndCheckSecret(undefined, deviceSn, apiKey) : { success: true, device: await findDeviceBySerial(undefined, deviceSn) };
  if (apiKey && !deviceCheck.success) {
    logger.warn(`[ShiftEngine] Punch rejected — device ${deviceSn}: ${deviceCheck.message}`);
    return { success: false, matched: false, message: deviceCheck.message, tenantId: null };
  }
  const device = deviceCheck.device || null;
  if (device) await touchDevicePing(device);

  // 2. Resolve tenant
  let tenantId = device ? device.tenantId : null;
  if (!tenantId) tenantId = await resolveTenantFromUser(biometricUserId);
  if (!tenantId) {
    // Try first registered tenant's default
    tenantId = memoryShifts.size ? Array.from(memoryShifts.keys())[0] : 'ten-school-001';
  }

  // 3. Match user (student first, then staff)
  let userRecord = null;
  let userKind = null;
  try {
    const student = await studentRepository.findByDeviceCode(tenantId, biometricUserId).catch(() => null);
    if (student) { userRecord = student; userKind = 'STUDENT'; }
  } catch (e) { /* ignore */ }
  if (!userRecord) {
    try {
      const staff = await hrRepository.findByDeviceCode(tenantId, biometricUserId).catch(() => null);
      if (staff) { userRecord = staff; userKind = 'STAFF'; }
    } catch (e) { /* ignore */ }
  }

  if (!userRecord) {
    const log = {
      id: `devlog-${Date.now()}`,
      tenantId,
      deviceSn: deviceSn || 'UNKNOWN',
      userDeviceCode: String(biometricUserId),
      punchTime: punchDate,
      punchType: safePunchType,
      processStatus: 'USER_NOT_FOUND',
      isProcessed: false,
      createdAt: new Date(),
    };
    memoryPunchLogs.unshift(log);
    attendanceRepository.memoryDeviceLogs?.unshift?.(log);
    return { success: false, matched: false, message: `No student or staff mapped to credential '${biometricUserId}'`, tenantId };
  }

  // 4. Resolve shift for the day
  const dayName = getDayName(punchDate);
  const userCtx = userKind === 'STUDENT'
    ? { studentId: userRecord.id, classId: userRecord.enrollments?.[0]?.classId, sectionId: userRecord.enrollments?.[0]?.sectionId }
    : { staffId: userRecord.id, department: userRecord.department };
  const shift = await resolveShiftForDay(tenantId, dayName, userCtx);

  // 5. Debounce check (same user + same punch type within window)
  const debounceMins = shift?.punchDebounceMinutes ?? 5;
  const recent = memoryPunchLogs.find(l =>
    l.tenantId === tenantId &&
    l.userDeviceCode === String(biometricUserId) &&
    l.punchType === safePunchType &&
    (punchDate - new Date(l.punchTime)) >= 0 &&
    (punchDate - new Date(l.punchTime)) < debounceMins * 60 * 1000
  );
  if (recent) {
    return {
      success: true, matched: true, isDuplicate: true,
      message: `Duplicate punch ignored — within ${debounceMins} minute window.`,
      status: recent.recordStatus || 'PRESENT',
      tenantId, userKind,
      userName: userRecord.fullName || userRecord.user?.fullName || '',
    };
  }

  const dateStr = punchDate.toISOString().split('T')[0];
  const isCheckout = safePunchType === 'CHECK_OUT';

  // 6a. CHECK_IN path (or first punch of the day)
  if (!isCheckout) {
    const outcome = processPunchAgainstShift(punchDate, shift);
    const record = {
      tenantId,
      studentId: userKind === 'STUDENT' ? userRecord.id : null,
      staffId: userKind === 'STAFF' ? userRecord.id : null,
      date: dateStr,
      status: outcome.status,
      checkInTime: punchDate,
      checkOutTime: null,
      lateMinutes: outcome.lateMinutes,
      earlyLeaveMinutes: 0,
      overtimeMinutes: 0,
      workMinutes: 0,
      shiftId: shift ? shift.id : null,
      method: device && device.deviceType === 'ZKTECO_ADMS' ? 'BIOMETRIC_FINGERPRINT' : 'WEBHOOK_DEVICE',
      deviceSn: deviceSn || (device ? device.deviceSerialNumber : null),
      remarks: outcome.status === 'LATE' ? `Late by ${outcome.lateMinutes} min` : 'Checked in',
      punchCount: 1,
    };

    // Persist via existing repos (keep legacy stores in sync)
    try {
      if (userKind === 'STUDENT' && attendanceRepository.memoryAttendance) {
        const key = `${tenantId}_${dateStr}_${userRecord.id}`;
        attendanceRepository.memoryAttendance.set(key, {
          id: `att-${Date.now()}`,
          tenantId, studentId: userRecord.id,
          classId: userRecord.enrollments?.[0]?.classId || 'c-01',
          sectionId: userRecord.enrollments?.[0]?.sectionId || 'sec-01',
          date: dateStr,
          status: outcome.status,
          method: record.method,
          inTime: punchDate, outTime: null,
          lateMinutes: outcome.lateMinutes,
          remarks: 'Device punch',
          recordedById: 'Biometric Device',
          createdAt: new Date(), updatedAt: new Date(),
        });
      } else if (userKind === 'STAFF' && hrRepository.memoryAttendance) {
        const existing = hrRepository.memoryAttendance.find(a => a.tenantId === tenantId && a.staffId === userRecord.id && a.date === dateStr);
        if (existing) {
          existing.checkInTime = punchDate;
          existing.status = outcome.status;
          existing.lateMinutes = outcome.lateMinutes;
          existing.shiftId = record.shiftId;
        } else {
          hrRepository.memoryAttendance.unshift({ id: `att-stf-${Date.now()}`, ...record, date: dateStr });
        }
      }
    } catch (e) { logger.debug('[ShiftEngine] legacy store sync:', e.message); }

    memoryPunchLogs.unshift({
      id: `devlog-${Date.now()}`, tenantId, deviceSn: deviceSn || 'UNKNOWN',
      userDeviceCode: String(biometricUserId), punchTime: punchDate, punchType: 'CHECK_IN',
      processStatus: outcome.status, recordStatus: outcome.status, isProcessed: true, createdAt: new Date(),
    });

    return {
      success: true, matched: true, isDuplicate: false,
      status: outcome.status,
      checkInTime: punchDate, checkOutTime: null,
      lateMinutes: outcome.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, workMinutes: 0,
      tenantId, userKind,
      userName: userRecord.fullName || userRecord.user?.fullName || '',
      shiftName: shift ? (shift.nameEn || shift.nameBn) : null,
      message: `Attendance marked: ${outcome.status}`,
    };
  }

  // 6b. CHECK_OUT path
  const outcome2in = processPunchAgainstShift(punchDate, shift); // for early-late reference
  let checkInTime = null;
  let priorLateMinutes = 0;
  let priorStatus = 'PRESENT';

  // Find today's check-in
  const priorLog = memoryPunchLogs.find(l =>
    l.tenantId === tenantId &&
    l.userDeviceCode === String(biometricUserId) &&
    l.punchType === 'CHECK_IN' &&
    new Date(l.punchTime).toISOString().split('T')[0] === dateStr
  );
  if (priorLog) { checkInTime = new Date(priorLog.punchTime); priorLateMinutes = priorLog.lateMinutes || 0; priorStatus = priorLog.recordStatus || 'PRESENT'; }

  if (!checkInTime) {
    // Look into legacy stores
    try {
      if (userKind === 'STUDENT' && attendanceRepository.memoryAttendance) {
        const rec = attendanceRepository.memoryAttendance.get(`${tenantId}_${dateStr}_${userRecord.id}`);
        if (rec && rec.inTime) { checkInTime = new Date(rec.inTime); priorLateMinutes = rec.lateMinutes || 0; priorStatus = rec.status; }
      } else if (userKind === 'STAFF' && hrRepository.memoryAttendance) {
        const rec = hrRepository.memoryAttendance.find(a => a.tenantId === tenantId && a.staffId === userRecord.id && a.date === dateStr);
        if (rec && rec.checkInTime) { checkInTime = new Date(rec.checkInTime); priorLateMinutes = rec.lateMinutes || 0; priorStatus = rec.status; }
      }
    } catch (e) { /* ignore */ }
  }

  const checkout = computeCheckoutOutcome(checkInTime || punchDate, punchDate, shift);
  const finalStatus = checkout.earlyLeaveMinutes > 0 ? 'EARLY_LEAVE' : priorStatus;

  try {
    if (userKind === 'STUDENT' && attendanceRepository.memoryAttendance) {
      const key = `${tenantId}_${dateStr}_${userRecord.id}`;
      const rec = attendanceRepository.memoryAttendance.get(key);
      if (rec) {
        rec.outTime = punchDate;
        rec.status = finalStatus;
        rec.earlyLeaveMinutes = checkout.earlyLeaveMinutes;
        rec.overtimeMinutes = checkout.overtimeMinutes;
        rec.workMinutes = checkout.workMinutes;
        rec.updatedAt = new Date();
      } else {
        attendanceRepository.memoryAttendance.set(key, {
          id: `att-${Date.now()}`, tenantId, studentId: userRecord.id,
          classId: userRecord.enrollments?.[0]?.classId || 'c-01',
          sectionId: userRecord.enrollments?.[0]?.sectionId || 'sec-01',
          date: dateStr, status: finalStatus, method: 'WEBHOOK_DEVICE',
          inTime: checkInTime, outTime: punchDate,
          lateMinutes: priorLateMinutes, earlyLeaveMinutes: checkout.earlyLeaveMinutes,
          overtimeMinutes: checkout.overtimeMinutes, workMinutes: checkout.workMinutes,
          remarks: 'Check-out punch', recordedById: 'Biometric Device',
          createdAt: new Date(), updatedAt: new Date(),
        });
      }
    } else if (userKind === 'STAFF' && hrRepository.memoryAttendance) {
      const rec = hrRepository.memoryAttendance.find(a => a.tenantId === tenantId && a.staffId === userRecord.id && a.date === dateStr);
      if (rec) {
        rec.checkOutTime = punchDate;
        rec.status = finalStatus;
        rec.earlyLeaveMinutes = checkout.earlyLeaveMinutes;
        rec.overtimeMinutes = checkout.overtimeMinutes;
        rec.workMinutes = checkout.workMinutes;
      } else {
        hrRepository.memoryAttendance.unshift({
          id: `att-stf-${Date.now()}`, tenantId, staffId: userRecord.id, date: dateStr,
          status: finalStatus, checkInTime, checkOutTime: punchDate,
          lateMinutes: priorLateMinutes, earlyLeaveMinutes: checkout.earlyLeaveMinutes,
          overtimeMinutes: checkout.overtimeMinutes, workMinutes: checkout.workMinutes,
          method: 'WEBHOOK_DEVICE', deviceSn: deviceSn || null, remarks: 'Check-out punch',
        });
      }
    }
  } catch (e) { logger.debug('[ShiftEngine] checkout sync:', e.message); }

  memoryPunchLogs.unshift({
    id: `devlog-${Date.now()}`, tenantId, deviceSn: deviceSn || 'UNKNOWN',
    userDeviceCode: String(biometricUserId), punchTime: punchDate, punchType: 'CHECK_OUT',
    processStatus: finalStatus, recordStatus: finalStatus,
    lateMinutes: priorLateMinutes, earlyLeaveMinutes: checkout.earlyLeaveMinutes,
    overtimeMinutes: checkout.overtimeMinutes, isProcessed: true, createdAt: new Date(),
  });

  return {
    success: true, matched: true, isDuplicate: false,
    status: finalStatus,
    checkInTime, checkOutTime: punchDate,
    lateMinutes: priorLateMinutes,
    earlyLeaveMinutes: checkout.earlyLeaveMinutes,
    overtimeMinutes: checkout.overtimeMinutes,
    workMinutes: checkout.workMinutes,
    tenantId, userKind,
    userName: userRecord.fullName || userRecord.user?.fullName || '',
    shiftName: shift ? (shift.nameEn || shift.nameBn) : null,
    message: `Check-out processed: ${finalStatus}`,
  };
}

async function deleteShift(tenantId, shiftId) {
  const map = getShiftsMap(tenantId);
  const existed = map.delete(shiftId);
  if (!isDbDisabled()) {
    try { await prisma.attendanceShift.deleteMany({ where: { id: shiftId, tenantId } }); }
    catch (e) { logger.debug('[ShiftEngine] deleteShift prisma:', e.message); }
  }
  // also drop assignments pointing at it
  const amap = getAssignmentsMap(tenantId);
  for (const [aid, a] of amap.entries()) if (a.shiftId === shiftId) amap.delete(aid);
  return existed;
}

async function deleteDevice(tenantId, deviceIdOrSerial) {
  const map = getDevicesMap(tenantId);
  let found = null;
  for (const d of map.values()) {
    if (d.id === deviceIdOrSerial || d.deviceSerialNumber === deviceIdOrSerial) { found = d; break; }
  }
  if (found) map.delete(found.deviceSerialNumber);
  if (!isDbDisabled()) {
    try { await prisma.biometricDevice.deleteMany({ where: { OR: [{ id: deviceIdOrSerial }, { deviceSerialNumber: deviceIdOrSerial }], tenantId } }); }
    catch (e) { logger.debug('[ShiftEngine] deleteDevice prisma:', e.message); }
  }
  return !!found;
}

async function listAssignments(tenantId) {
  if (!isDbDisabled()) {
    try {
      const rows = await prisma.attendanceShiftAssignment.findMany({ where: { tenantId } });
      if (rows.length) return rows;
    } catch (e) { /* fall through */ }
  }
  return Array.from(getAssignmentsMap(tenantId).values());
}

async function deleteAssignment(tenantId, assignmentId) {
  const map = getAssignmentsMap(tenantId);
  const existed = map.delete(assignmentId);
  if (!isDbDisabled()) {
    try { await prisma.attendanceShiftAssignment.deleteMany({ where: { id: assignmentId, tenantId } }); }
    catch (e) { logger.debug('[ShiftEngine] deleteAssignment prisma:', e.message); }
  }
  return existed;
}

async function regenerateDeviceSecret(tenantId, deviceIdOrSerial) {
  const device = await findDeviceBySerial(tenantId, deviceIdOrSerial).catch(() => null);
  const map = getDevicesMap(tenantId);
  let target = device;
  if (!target) {
    for (const d of map.values()) if (d.id === deviceIdOrSerial || d.deviceSerialNumber === deviceIdOrSerial) { target = d; break; }
  }
  if (!target) return null;
  target.apiSecretKey = `rizex-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`;
  target.updatedAt = new Date();
  if (!isDbDisabled()) {
    try { await prisma.biometricDevice.update({ where: { id: target.id }, data: { apiSecretKey: target.apiSecretKey } }); }
    catch (e) { logger.debug('[ShiftEngine] regen secret prisma:', e.message); }
  }
  return target;
}

async function setDeviceActive(tenantId, deviceIdOrSerial, isActive) {
  const map = getDevicesMap(tenantId);
  let target = null;
  for (const d of map.values()) if (d.id === deviceIdOrSerial || d.deviceSerialNumber === deviceIdOrSerial) { target = d; break; }
  if (!target) return null;
  target.isActive = !!isActive;
  target.updatedAt = new Date();
  if (!isDbDisabled()) {
    try { await prisma.biometricDevice.update({ where: { id: target.id }, data: { isActive: target.isActive } }); }
    catch (e) { logger.debug('[ShiftEngine] setDeviceActive prisma:', e.message); }
  }
  return target;
}

function previewShiftRules(shift) {
  if (!shift) return null;
  const addMins = (hm, mins) => {
    const [h, m] = String(hm || '08:00').split(':').map(Number);
    const total = (h || 0) * 60 + (m || 0) + (mins || 0);
    const hh = String(Math.floor(total / 60) % 24).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  };
  return {
    onTimeWindow: `${shift.checkInWindowStart || '—'}–${addMins(shift.startTime, shift.lateGraceMinutes ?? 15)}`,
    lateAfter: addMins(shift.startTime, shift.lateGraceMinutes ?? 15),
    halfDayAfter: shift.halfDayCutoffTime || null,
    earlyLeaveBefore: addMins(shift.endTime, -(shift.earlyLeaveGraceMinutes ?? 15)),
    overtimeAfter: addMins(shift.startTime, shift.overtimeStartAfterMinutes ?? 30),
  };
}

export default {
  resolveShiftForDay,
  processPunchAgainstShift,
  computeCheckoutOutcome,
  processUniversalPunch,
  findDeviceBySerial,
  createDevice,
  listDevices,
  findDeviceAndCheckSecret,
  findShift,
  listShifts,
  createShift,
  deleteShift,
  updateShiftAssignment,
  listAssignments,
  deleteAssignment,
  listActiveDevices,
  deleteDevice,
  regenerateDeviceSecret,
  setDeviceActive,
  previewShiftRules,
  memoryPunchLogs,
};