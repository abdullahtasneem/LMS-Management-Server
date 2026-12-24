/**
 * Routine Studio Repository
 * Handles Weekly Class Matrix, Custom Periods, Universal Master Routine,
 * Teacher Workload, Weekly Topics, Full-Year Studio, and Govt Holidays.
 * Strictly scoped by tenantId.
 */

const crypto = require('crypto');
const { prisma } = require('../config/database');
const _academicRepo_mod = require('./academic.repository');

const academicRepo = _academicRepo_mod?.default || _academicRepo_mod;
const _hrRepo_mod = require('./hr.repository');

const hrRepo = _hrRepo_mod?.default || _hrRepo_mod;

const CLASS_PRESETS = [
  { key: 'PLAY', nameEn: 'Play', nameBn: 'প্লে' },
  { key: 'NURSERY', nameEn: 'Nursery', nameBn: 'নার্সারি' },
  { key: 'KG', nameEn: 'KG', nameBn: 'কেজি' },
  { key: 'CLASS_1', nameEn: 'Class 1', nameBn: '১ম শ্রেণি' },
  { key: 'CLASS_2', nameEn: 'Class 2', nameBn: '২য় শ্রেণি' },
  { key: 'CLASS_3', nameEn: 'Class 3', nameBn: '৩য় শ্রেণি' },
  { key: 'CLASS_4', nameEn: 'Class 4', nameBn: '৪র্থ শ্রেণি' },
  { key: 'CLASS_5', nameEn: 'Class 5', nameBn: '৫ম শ্রেণি' },
  { key: 'CLASS_6', nameEn: 'Class 6', nameBn: '৬ষ্ঠ শ্রেণি' },
  { key: 'CLASS_7', nameEn: 'Class 7', nameBn: '৭ম শ্রেণি' },
  { key: 'CLASS_8', nameEn: 'Class 8', nameBn: '৮ম শ্রেণি' },
  { key: 'CLASS_9_SCI', nameEn: 'Class 9 (Science)', nameBn: '৯ম শ্রেণি (বিজ্ঞান)' },
  { key: 'CLASS_9_BUS', nameEn: 'Class 9 (Business)', nameBn: '৯ম শ্রেণি (ব্যবসায়)' },
  { key: 'CLASS_9_HUM', nameEn: 'Class 9 (Humanities)', nameBn: '৯ম শ্রেণি (মানবিক)' },
  { key: 'CLASS_10_SCI', nameEn: 'Class 10 (Science)', nameBn: '১০ম শ্রেণি (বিজ্ঞান)' },
  { key: 'CLASS_10_BUS', nameEn: 'Class 10 (Business)', nameBn: '১০ম শ্রেণি (ব্যবসায়)' },
  { key: 'CLASS_10_HUM', nameEn: 'Class 10 (Humanities)', nameBn: '১০ম শ্রেণি (মানবিক)' },
  { key: 'CLASS_11_SCI', nameEn: 'Class 11 (Science)', nameBn: 'একাদশ শ্রেণি (বিজ্ঞান)' },
  { key: 'CLASS_11_COM', nameEn: 'Class 11 (Commerce)', nameBn: 'একাদশ শ্রেণি (বাণিজ্য)' },
  { key: 'CLASS_11_HUM', nameEn: 'Class 11 (Humanities)', nameBn: 'একাদশ শ্রেণি (মানবিক)' },
  { key: 'CLASS_12_SCI', nameEn: 'Class 12 (Science)', nameBn: 'দ্বাদশ শ্রেণি (বিজ্ঞান)' },
  { key: 'CLASS_12_COM', nameEn: 'Class 12 (Commerce)', nameBn: 'দ্বাদশ শ্রেণি (বাণিজ্য)' },
  { key: 'CLASS_12_HUM', nameEn: 'Class 12 (Humanities)', nameBn: 'দ্বাদশ শ্রেণি (মানবিক)' },
];

const DEFAULT_PERIODS_BY_SHIFT = {
  DAY: [
    { periodKey: 'P1', label: '1st Period', startTime: '10:00', endTime: '10:45', isBreak: false, sortOrder: 1 },
    { periodKey: 'P2', label: '2nd Period', startTime: '10:45', endTime: '11:30', isBreak: false, sortOrder: 2 },
    { periodKey: 'BREAK', label: 'Prayer / Tiffin Break', startTime: '11:30', endTime: '12:15', isBreak: true, sortOrder: 3 },
    { periodKey: 'P3', label: '3rd Period', startTime: '12:15', endTime: '13:00', isBreak: false, sortOrder: 4 },
    { periodKey: 'P4', label: '4th Period', startTime: '13:00', endTime: '13:45', isBreak: false, sortOrder: 5 },
    { periodKey: 'P5', label: '5th Period', startTime: '13:45', endTime: '14:30', isBreak: false, sortOrder: 6 },
    { periodKey: 'P6', label: '6th Period', startTime: '14:30', endTime: '15:15', isBreak: false, sortOrder: 7 },
  ],
  MORNING: [
    { periodKey: 'P1', label: '1st Period', startTime: '07:30', endTime: '08:10', isBreak: false, sortOrder: 1 },
    { periodKey: 'P2', label: '2nd Period', startTime: '08:10', endTime: '08:50', isBreak: false, sortOrder: 2 },
    { periodKey: 'BREAK', label: 'Prayer / Tiffin Break', startTime: '08:50', endTime: '09:20', isBreak: true, sortOrder: 3 },
    { periodKey: 'P3', label: '3rd Period', startTime: '09:20', endTime: '10:00', isBreak: false, sortOrder: 4 },
    { periodKey: 'P4', label: '4th Period', startTime: '10:00', endTime: '10:40', isBreak: false, sortOrder: 5 },
    { periodKey: 'P5', label: '5th Period', startTime: '10:40', endTime: '11:20', isBreak: false, sortOrder: 6 },
    { periodKey: 'P6', label: '6th Period', startTime: '11:20', endTime: '12:00', isBreak: false, sortOrder: 7 },
  ],
};

const DAYS_ORDER = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI'];

const DEFAULT_HOLIDAYS = [
  { titleEn: 'International Mother Language Day', titleBn: 'আন্তর্জাতিক মাতৃভাষা দিবস', category: 'NATIONAL', startDate: '2026-02-21' },
  { titleEn: 'Independence & National Day', titleBn: 'স্বাধীনতা ও জাতীয় দিবস', category: 'NATIONAL', startDate: '2026-03-26' },
  { titleEn: 'Eid-ul-Fitr Holiday', titleBn: 'পবিত্র ঈদুল ফিতর', category: 'RELIGIOUS', startDate: '2026-03-20', endDate: '2026-03-24' },
  { titleEn: 'Pahela Baishakh (Bengali New Year)', titleBn: 'পহেলা বৈশাখ', category: 'CULTURAL', startDate: '2026-04-14' },
  { titleEn: 'May Day', titleBn: 'মে দিবস', category: 'NATIONAL', startDate: '2026-05-01' },
  { titleEn: 'Eid-ul-Adha Holiday', titleBn: 'পবিত্র ঈদুল আজহা', category: 'RELIGIOUS', startDate: '2026-05-27', endDate: '2026-05-31' },
  { titleEn: 'Victory Day', titleBn: 'মহান বিজয় দিবস', category: 'NATIONAL', startDate: '2026-12-16' },
];

class RoutineRepository {
  constructor() {
    this.memPeriods = new Map();
    this.memSlots = new Map();
    this.memUniversal = new Map();
    this.memDuty = new Map();
    this.memHolidays = new Map();
    this.memFullYear = new Map();
  }

  _useDb() {
    return process.env.DB_DISABLED !== 'true' && prisma;
  }

  async getClassCatalog(tenantId, instituteType) {
    const dbClasses = await academicRepo.getClasses(tenantId).catch(() => []);
    const merged = [...CLASS_PRESETS];
    for (const c of dbClasses || []) {
      const key = c.id || c.name;
      if (!merged.some((p) => p.key === key || p.nameEn.toLowerCase() === String(c.name || '').toLowerCase())) {
        merged.push({
          key,
          nameEn: c.name || c.nameBn,
          nameBn: c.nameBn || c.name,
          isCustomDb: true,
        });
      }
    }
    return merged;
  }

  async getSectionsCatalog(tenantId) {
    const dbSections = academicRepo.getSectionsWithStudentCount ? await academicRepo.getSectionsWithStudentCount(tenantId).catch(() => []) : [];
    const base = [
      { key: 'A', nameEn: 'A / Padma', nameBn: 'ক / পদ্মা' },
      { key: 'B', nameEn: 'B / Meghna', nameBn: 'খ / মেঘনা' },
      { key: 'C', nameEn: 'C / Jamuna', nameBn: 'গ / যমুনা' },
    ];
    for (const s of dbSections || []) {
      if (s.name && !base.some((b) => b.key === s.name || b.nameEn === s.name)) {
        base.push({ key: s.id || s.name, nameEn: s.name, nameBn: s.nameBn || s.name });
      }
    }
    return base;
  }

  async getTeachersCatalog(tenantId) {
    const staff = hrRepo.listStaff ? await hrRepo.listStaff(tenantId).catch(() => []) : [];
    const teachers = (staff || []).filter((s) => s.category === 'TEACHING' || /teacher|ustad|lecturer|professor|শিক্ষক|ওস্তাদ/i.test(s.designation || ''));
    return teachers.length > 0 ? teachers : (staff || []);
  }

  async getPeriods(tenantId, shiftKey = 'DAY', classKey = null) {
    const sKey = shiftKey === 'MORNING' ? 'MORNING' : 'DAY';
    if (this._useDb()) {
      const rows = await prisma.routinePeriodTemplate.findMany({
        where: { tenantId, shiftName: sKey, classId: classKey || null },
        orderBy: { sortOrder: 'asc' },
      });
      if (rows.length > 0) return rows;
      if (classKey) {
        const fallback = await prisma.routinePeriodTemplate.findMany({
          where: { tenantId, shiftName: sKey, classId: null },
          orderBy: { sortOrder: 'asc' },
        });
        if (fallback.length > 0) return fallback;
      }
    }
    const memKey = `${tenantId}:${sKey}:${classKey || 'DEFAULT'}`;
    if (this.memPeriods.has(memKey)) return this.memPeriods.get(memKey);
    const defKey = `${tenantId}:${sKey}:DEFAULT`;
    if (this.memPeriods.has(defKey)) return this.memPeriods.get(defKey);
    return DEFAULT_PERIODS_BY_SHIFT[sKey].map((p, i) => ({ id: `def-${sKey}-${i}`, ...p }));
  }

  async savePeriods(tenantId, { shiftKey = 'DAY', classKey = null, copySourceClass = null, periods = [] }) {
    const sKey = shiftKey === 'MORNING' ? 'MORNING' : 'DAY';
    let finalPeriods = periods;
    if (copySourceClass && (!periods || periods.length === 0)) {
      finalPeriods = await this.getPeriods(tenantId, sKey, copySourceClass === 'DEFAULT' ? null : copySourceClass);
    }
    const normalized = (finalPeriods || []).map((p, idx) => ({
      id: p.id || crypto.randomUUID(),
      tenantId,
      shiftName: sKey,
      classId: classKey && classKey !== 'ALL' ? classKey : null,
      periodKey: p.periodKey || (p.isBreak ? 'BREAK' : `P${idx + 1}`),
      label: p.label || `Period ${idx + 1}`,
      startTime: p.startTime || '10:00',
      endTime: p.endTime || '10:45',
      isBreak: Boolean(p.isBreak),
      sortOrder: idx + 1,
    }));

    if (this._useDb()) {
      await prisma.routinePeriodTemplate.deleteMany({
        where: { tenantId, shiftName: sKey, classId: classKey && classKey !== 'ALL' ? classKey : null },
      });
      if (normalized.length > 0) {
        await prisma.routinePeriodTemplate.createMany({ data: normalized });
      }
    }
    const memKey = `${tenantId}:${sKey}:${classKey && classKey !== 'ALL' ? classKey : 'DEFAULT'}`;
    this.memPeriods.set(memKey, normalized);
    return normalized;
  }

  async getSlots(tenantId, filters = {}) {
    const sessionLabel = filters.sessionLabel || '2026-2027';
    const classKey = filters.classKey || 'CLASS_6';
    const sectionKey = filters.sectionKey || 'A';
    const shiftKey = filters.shiftKey || 'DAY';
    const weekNumber = Number(filters.weekNumber || 1);

    if (this._useDb()) {
      const rows = await prisma.routineSlot.findMany({
        where: {
          tenantId,
          sessionLabel,
          classKey,
          sectionKey,
          shiftKey,
          OR: [{ scope: 'ALL_WEEKS' }, { weekNumber }],
        },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
      return rows;
    }

    const all = this.memSlots.get(tenantId) || [];
    return all.filter(
      (s) =>
        s.sessionLabel === sessionLabel &&
        s.classKey === classKey &&
        s.sectionKey === sectionKey &&
        s.shiftKey === shiftKey &&
        (s.scope === 'ALL_WEEKS' || Number(s.weekNumber) === weekNumber)
    );
  }

  async detectConflicts(tenantId, candidate) {
    if (candidate.isBreak || candidate.isHoliday) return [];
    const conflicts = [];
    let peers = [];
    if (this._useDb()) {
      peers = await prisma.routineSlot.findMany({
        where: {
          tenantId,
          sessionLabel: candidate.sessionLabel,
          shiftKey: candidate.shiftKey,
          dayOfWeek: candidate.dayOfWeek,
          periodKey: candidate.periodKey,
          isBreak: false,
          isHoliday: false,
          NOT: candidate.id ? { id: candidate.id } : undefined,
        },
      });
    } else {
      peers = (this.memSlots.get(tenantId) || []).filter(
        (s) =>
          s.id !== candidate.id &&
          s.sessionLabel === candidate.sessionLabel &&
          s.shiftKey === candidate.shiftKey &&
          s.dayOfWeek === candidate.dayOfWeek &&
          s.periodKey === candidate.periodKey &&
          !s.isBreak &&
          !s.isHoliday
      );
    }

    for (const p of peers) {
      if (p.classKey === candidate.classKey && p.sectionKey === candidate.sectionKey) continue;
      if (candidate.teacherName && p.teacherName && p.teacherName.toLowerCase() === candidate.teacherName.toLowerCase()) {
        conflicts.push(`Teacher "${candidate.teacherName}" is already booked in ${p.classKey} (${p.sectionKey})`);
      }
      if (candidate.roomNo && p.roomNo && p.roomNo.toLowerCase() === candidate.roomNo.toLowerCase()) {
        conflicts.push(`Room "${candidate.roomNo}" is already booked by ${p.classKey} (${p.sectionKey})`);
      }
    }
    return conflicts;
  }

  async upsertSlot(tenantId, data) {
    const conflicts = await this.detectConflicts(tenantId, data);
    const id = data.id || crypto.randomUUID();
    const record = {
      id,
      tenantId,
      sessionLabel: data.sessionLabel || '2026-2027',
      calendarYear: Number(data.calendarYear || 2026),
      monthNumber: Number(data.monthNumber || 1),
      weekNumber: Number(data.weekNumber || 1),
      scope: data.scope === 'THIS_WEEK' ? 'THIS_WEEK' : 'ALL_WEEKS',
      classKey: data.classKey || 'CLASS_6',
      sectionKey: data.sectionKey || 'A',
      shiftKey: data.shiftKey || 'DAY',
      dayOfWeek: data.dayOfWeek,
      periodKey: data.periodKey,
      startTime: data.startTime || '10:00',
      endTime: data.endTime || '10:45',
      subjectName: data.isBreak ? 'Prayer / Tiffin Break' : (data.isHoliday ? (data.holidayTitle || 'Holiday') : data.subjectName),
      subjectCode: data.subjectCode || null,
      teacherStaffId: data.teacherStaffId || null,
      teacherName: data.teacherName || null,
      roomNo: data.roomNo || null,
      topic: data.topic || null,
      isBreak: Boolean(data.isBreak),
      isHoliday: Boolean(data.isHoliday),
      holidayTitle: data.holidayTitle || null,
      isPublished: Boolean(data.isPublished),
    };

    if (this._useDb()) {
      const existing = await prisma.routineSlot.findFirst({
        where: {
          tenantId,
          sessionLabel: record.sessionLabel,
          classKey: record.classKey,
          sectionKey: record.sectionKey,
          shiftKey: record.shiftKey,
          dayOfWeek: record.dayOfWeek,
          periodKey: record.periodKey,
        },
      });
      const saved = existing
        ? await prisma.routineSlot.update({ where: { id: existing.id }, data: record })
        : await prisma.routineSlot.create({ data: record });
      return { slot: saved, conflicts };
    }

    const list = this.memSlots.get(tenantId) || [];
    const idx = list.findIndex(
      (s) =>
        s.id === id ||
        (s.sessionLabel === record.sessionLabel &&
          s.classKey === record.classKey &&
          s.sectionKey === record.sectionKey &&
          s.shiftKey === record.shiftKey &&
          s.dayOfWeek === record.dayOfWeek &&
          s.periodKey === record.periodKey)
    );
    if (idx >= 0) list[idx] = { ...list[idx], ...record, id: list[idx].id };
    else list.push(record);
    this.memSlots.set(tenantId, list);
    return { slot: record, conflicts };
  }

  async deleteSlot(tenantId, slotId) {
    if (this._useDb()) {
      await prisma.routineSlot.deleteMany({ where: { id: slotId, tenantId } });
      return true;
    }
    const list = (this.memSlots.get(tenantId) || []).filter((s) => s.id !== slotId);
    this.memSlots.set(tenantId, list);
    return true;
  }

  async autoFillPreset(tenantId, filters = {}) {
    const periods = await this.getPeriods(tenantId, filters.shiftKey || 'DAY', filters.classKey);
    const teachers = await this.getTeachersCatalog(tenantId);
    const subjects = ['Bangla', 'English', 'Mathematics', 'Science', 'ICT', 'Religion & Moral'];
    const activeDays = ['SUN', 'MON', 'TUE', 'WED', 'THU'];
    let created = 0;

    for (let dIdx = 0; dIdx < activeDays.length; dIdx++) {
      for (let pIdx = 0; pIdx < periods.length; pIdx++) {
        const p = periods[pIdx];
        const subj = subjects[(dIdx + pIdx) % subjects.length];
        const t = teachers.length > 0 ? teachers[(dIdx + pIdx) % teachers.length] : null;
        await this.upsertSlot(tenantId, {
          ...filters,
          dayOfWeek: activeDays[dIdx],
          periodKey: p.periodKey,
          startTime: p.startTime,
          endTime: p.endTime,
          subjectName: p.isBreak ? p.label : subj,
          teacherStaffId: p.isBreak ? null : (t ? t.id : null),
          teacherName: p.isBreak ? null : (t ? (t.fullName || t.name) : `Teacher ${((dIdx + pIdx) % 4) + 1}`),
          roomNo: p.isBreak ? null : `R-${101 + ((pIdx + 1) % 5)}`,
          isBreak: p.isBreak,
          scope: 'ALL_WEEKS',
        });
        created++;
      }
    }
    return created;
  }

  async publishRoutine(tenantId, filters = {}) {
    if (this._useDb()) {
      await prisma.routineSlot.updateMany({
        where: {
          tenantId,
          sessionLabel: filters.sessionLabel || '2026-2027',
          classKey: filters.classKey || 'CLASS_6',
          sectionKey: filters.sectionKey || 'A',
          shiftKey: filters.shiftKey || 'DAY',
        },
        data: { isPublished: true },
      });
      return true;
    }
    const list = this.memSlots.get(tenantId) || [];
    for (const s of list) {
      if (s.classKey === (filters.classKey || 'CLASS_6') && s.sectionKey === (filters.sectionKey || 'A')) {
        s.isPublished = true;
      }
    }
    this.memSlots.set(tenantId, list);
    return true;
  }

  async saveWeeklyTopics(tenantId, updates = []) {
    if (!Array.isArray(updates)) return 0;
    let count = 0;
    for (const u of updates) {
      if (!u.id) continue;
      if (this._useDb()) {
        await prisma.routineSlot.updateMany({ where: { id: u.id, tenantId }, data: { topic: u.topic || '' } });
      } else {
        const list = this.memSlots.get(tenantId) || [];
        const item = list.find((s) => s.id === u.id);
        if (item) item.topic = u.topic || '';
      }
      count++;
    }
    return count;
  }

  async getTeacherWorkload(tenantId, filters = {}) {
    const slots = this._useDb()
      ? await prisma.routineSlot.findMany({
          where: {
            tenantId,
            sessionLabel: filters.sessionLabel || '2026-2027',
            shiftKey: filters.shiftKey || undefined,
            isBreak: false,
            isHoliday: false,
          },
        })
      : (this.memSlots.get(tenantId) || []).filter((s) => !s.isBreak && !s.isHoliday);

    const teachers = await this.getTeachersCatalog(tenantId);
    const map = new Map();

    for (const t of teachers) {
      const name = t.fullName || t.name || 'Staff';
      map.set(name.toLowerCase(), {
        staffId: t.id,
        name,
        department: t.department || 'Academic',
        designation: t.designation || 'Teacher',
        weeklyPeriods: 0,
        dailyCounts: { SAT: 0, SUN: 0, MON: 0, TUE: 0, WED: 0, THU: 0, FRI: 0 },
      });
    }

    for (const s of slots) {
      if (!s.teacherName) continue;
      const key = s.teacherName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          staffId: s.teacherStaffId || null,
          name: s.teacherName,
          department: 'Academic',
          designation: 'Teacher',
          weeklyPeriods: 0,
          dailyCounts: { SAT: 0, SUN: 0, MON: 0, TUE: 0, WED: 0, THU: 0, FRI: 0 },
        });
      }
      const row = map.get(key);
      row.weeklyPeriods += 1;
      if (row.dailyCounts[s.dayOfWeek] !== undefined) row.dailyCounts[s.dayOfWeek] += 1;
    }

    return [...map.values()].map((r) => {
      const maxDaily = Math.max(...Object.values(r.dailyCounts));
      let status = 'BALANCED';
      if (r.weeklyPeriods === 0) status = 'UNASSIGNED';
      else if (r.weeklyPeriods > 24 || maxDaily > 5) status = 'OVERLOADED';
      else if (r.weeklyPeriods < 10) status = 'LIGHT';
      return { ...r, maxDaily, status };
    });
  }

  // --- Universal Master Routine ---
  async getUniversalMaster(tenantId) {
    let rows = [];
    let dutyRosters = [];
    if (this._useDb()) {
      rows = await prisma.universalRoutineRow.findMany({ where: { tenantId }, orderBy: { sortOrder: 'asc' } });
      dutyRosters = await prisma.universalDutyRoster.findMany({ where: { tenantId } });
    } else {
      rows = this.memUniversal.get(tenantId) || [];
      dutyRosters = this.memDuty.get(tenantId) || [];
    }
    return { rows, dutyRosters };
  }

  async addUniversalRow(tenantId, { classTitle, assemblyNote, slotsJson, notes }) {
    const row = {
      id: crypto.randomUUID(),
      tenantId,
      classTitle,
      assemblyNote: assemblyNote || 'National Anthem & PT',
      slotsJson: slotsJson || {},
      notes: notes || '',
      sortOrder: Date.now() % 100000,
      isPublished: false,
    };
    if (this._useDb()) {
      return prisma.universalRoutineRow.create({ data: row });
    }
    const list = this.memUniversal.get(tenantId) || [];
    list.push(row);
    this.memUniversal.set(tenantId, list);
    return row;
  }

  async updateUniversalSlot(tenantId, { rowId, periodKey, dayKey, subject, teacher }) {
    let row = null;
    if (this._useDb()) {
      row = await prisma.universalRoutineRow.findFirst({ where: { id: rowId, tenantId } });
    } else {
      row = (this.memUniversal.get(tenantId) || []).find((r) => r.id === rowId);
    }
    if (!row) return null;
    const slots = { ...(row.slotsJson || {}) };
    if (dayKey && dayKey !== 'ALL') {
      slots[periodKey] = slots[periodKey] || {};
      slots[periodKey][dayKey] = { subject, teacher };
    } else {
      slots[periodKey] = { ALL: { subject, teacher } };
    }
    if (this._useDb()) {
      return prisma.universalRoutineRow.update({ where: { id: rowId }, data: { slotsJson: slots } });
    }
    row.slotsJson = slots;
    return row;
  }

  async loadUniversalSample(tenantId) {
    const samples = [
      { classTitle: 'Class 6 — Section A', slotsJson: { P1: { ALL: { subject: 'Bangla', teacher: 'AR' } }, P2: { ALL: { subject: 'English', teacher: 'MK' } }, P3: { ALL: { subject: 'Math', teacher: 'SH' } }, P4: { ALL: { subject: 'Science', teacher: 'TR' } }, P5: { ALL: { subject: 'ICT', teacher: 'NF' } }, P6: { ALL: { subject: 'BGS', teacher: 'RS' } }, P7: { ALL: { subject: 'Religion', teacher: 'MH' } } }, notes: 'Room 101' },
      { classTitle: 'Class 7 — Section A', slotsJson: { P1: { ALL: { subject: 'English', teacher: 'MK' } }, P2: { ALL: { subject: 'Math', teacher: 'SH' } }, P3: { ALL: { subject: 'Bangla', teacher: 'AR' } }, P4: { ALL: { subject: 'ICT', teacher: 'NF' } }, P5: { ALL: { subject: 'Science', teacher: 'TR' } }, P6: { ALL: { subject: 'Religion', teacher: 'MH' } }, P7: { ALL: { subject: 'BGS', teacher: 'RS' } } }, notes: 'Room 102' },
    ];
    if (this._useDb()) {
      await prisma.universalRoutineRow.deleteMany({ where: { tenantId } });
      for (let i = 0; i < samples.length; i++) {
        await prisma.universalRoutineRow.create({ data: { id: crypto.randomUUID(), tenantId, ...samples[i], sortOrder: i + 1 } });
      }
      return this.getUniversalMaster(tenantId);
    }
    this.memUniversal.set(tenantId, samples.map((s, i) => ({ id: crypto.randomUUID(), tenantId, ...s, sortOrder: i + 1 })));
    return this.getUniversalMaster(tenantId);
  }

  async saveDutyRoster(tenantId, { dayOfWeek, assemblyTeacher, assemblyBanner, supervisorsJson }) {
    const data = { tenantId, dayOfWeek, assemblyTeacher, assemblyBanner, supervisorsJson: supervisorsJson || {} };
    if (this._useDb()) {
      return prisma.universalDutyRoster.upsert({
        where: { tenantId_dayOfWeek: { tenantId, dayOfWeek } },
        create: { id: crypto.randomUUID(), ...data },
        update: data,
      });
    }
    const list = this.memDuty.get(tenantId) || [];
    const idx = list.findIndex((d) => d.dayOfWeek === dayOfWeek);
    if (idx >= 0) list[idx] = { ...list[idx], ...data };
    else list.push({ id: crypto.randomUUID(), ...data });
    this.memDuty.set(tenantId, list);
    return data;
  }

  async resetUniversal(tenantId) {
    if (this._useDb()) await prisma.universalRoutineRow.deleteMany({ where: { tenantId } });
    this.memUniversal.set(tenantId, []);
    return true;
  }

  // --- Holidays ---
  async getHolidays(tenantId, year = 2026, category = 'ALL') {
    let rows = [];
    if (this._useDb()) {
      rows = await prisma.instituteHoliday.findMany({
        where: { tenantId, calendarYear: Number(year), ...(category !== 'ALL' ? { category } : {}) },
        orderBy: { startDate: 'asc' },
      });
      if (rows.length === 0 && category === 'ALL') {
        const seed = DEFAULT_HOLIDAYS.map((h) => ({
          id: crypto.randomUUID(),
          tenantId,
          calendarYear: Number(year),
          titleEn: h.titleEn,
          titleBn: h.titleBn,
          category: h.category,
          startDate: new Date(h.startDate),
          endDate: h.endDate ? new Date(h.endDate) : null,
          isGovt: true,
        }));
        await prisma.instituteHoliday.createMany({ data: seed });
        rows = seed;
      }
      return rows;
    }

    if (!this.memHolidays.has(tenantId)) {
      this.memHolidays.set(
        tenantId,
        DEFAULT_HOLIDAYS.map((h) => ({
          id: crypto.randomUUID(),
          tenantId,
          calendarYear: 2026,
          ...h,
          isGovt: true,
        }))
      );
    }
    return (this.memHolidays.get(tenantId) || []).filter(
      (h) => Number(h.calendarYear) === Number(year) && (category === 'ALL' || h.category === category)
    );
  }

  async createHoliday(tenantId, data) {
    const rec = {
      id: crypto.randomUUID(),
      tenantId,
      calendarYear: Number(data.calendarYear || 2026),
      titleEn: data.titleEn,
      titleBn: data.titleBn || data.titleEn,
      category: data.category || 'NATIONAL',
      startDate: new Date(data.startDate),
      endDate: data.endDate ? new Date(data.endDate) : null,
      isGovt: Boolean(data.isGovt),
    };
    if (this._useDb()) return prisma.instituteHoliday.create({ data: rec });
    const list = this.memHolidays.get(tenantId) || [];
    list.push(rec);
    this.memHolidays.set(tenantId, list);
    return rec;
  }

  async deleteHoliday(tenantId, id) {
    if (this._useDb()) {
      await prisma.instituteHoliday.deleteMany({ where: { id, tenantId } });
      return true;
    }
    const list = (this.memHolidays.get(tenantId) || []).filter((h) => h.id !== id);
    this.memHolidays.set(tenantId, list);
    return true;
  }
}

export default new RoutineRepository();
module.exports.CLASS_PRESETS = CLASS_PRESETS;
module.exports.DAYS_ORDER = DAYS_ORDER;
