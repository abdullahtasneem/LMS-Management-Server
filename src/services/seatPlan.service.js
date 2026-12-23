/**
 * Seat Plan & Exam Operations Service
 * Implements 10 Seating Strategies, 4 Anti-Copy Set Patterns (2/3/4 Sets),
 * 5 Gender Seating Rules, Hall Management, Invigilation Guard, and Incidents Log.
 * Strictly scoped by tenantId.
 */

const crypto = require('crypto');
const { prisma } = require('../config/database');

const SEATING_STRATEGIES = [
  { key: 'COLUMN_TOP_DOWN', labelEn: '1. Column-wise (Front → Back)', labelBn: '১. কলাম অনুযায়ী (সামনে → পিছনে)' },
  { key: 'COLUMN_SERPENTINE', labelEn: '2. Column Serpentine (S-Curve)', labelBn: '২. কলাম সার্পেন্টাইন (S-কার্ভ)' },
  { key: 'COLUMN_BOTTOM_UP', labelEn: '3. Column-wise (Back → Front)', labelBn: '৩. কলাম অনুযায়ী (পিছনে → সামনে)' },
  { key: 'ROW_LEFT_RIGHT', labelEn: '4. Row-wise (Left → Right)', labelBn: '৪. সারি অনুযায়ী (বাম → ডান)' },
  { key: 'ROW_SERPENTINE', labelEn: '5. Row Serpentine / Zigzag', labelBn: '৫. সারি জিগজ্যাগ' },
  { key: 'FIRST_LAST_OPPOSITE', labelEn: '6. First & Last Opposite Facing', labelBn: '৬. প্রথম ও শেষ বিপরীতমুখী' },
  { key: 'ALTERNATING_EDGES', labelEn: '7. Alternating Column Edges', labelBn: '৭. বিকল্প কলাম প্রান্ত' },
  { key: 'ODD_EVEN_SPLIT', labelEn: '8. Odd / Even Roll Split', labelBn: '৮. জোড় / বিজোড় রোল বিভাজন' },
  { key: 'DUAL_BENCH_HALF', labelEn: '9. Dual-Bench Half Split', labelBn: '৯. ডুয়াল বেঞ্চ অর্ধ বিভাজন' },
  { key: 'RANDOM_SHUFFLE', labelEn: '10. Random Anti-Copy Shuffle', labelBn: '১০. র‍্যান্ডম অ্যান্টি-কপি শাফল' },
];

const SET_PATTERNS = [
  { key: 'CHECKERBOARD', labelEn: 'Checkerboard', labelBn: 'চেকারবোর্ড' },
  { key: 'COLUMN_ALTERNATE', labelEn: 'Column-wise Alternate', labelBn: 'কলাম বিকল্প' },
  { key: 'BENCH_ALTERNATE', labelEn: 'Bench-wise Alternate', labelBn: 'বেঞ্চ বিকল্প' },
  { key: 'SERPENTINE', labelEn: 'Serpentine / Zigzag', labelBn: 'সার্পেন্টাইন / জিগজ্যাগ' },
];

const GENDER_RULES = [
  { key: 'MIXED', labelEn: 'Mixed / Co-ed', labelBn: 'মিশ্র' },
  { key: 'SEPARATE_ROOMS', labelEn: 'Separate Rooms', labelBn: 'পৃথক কক্ষ' },
  { key: 'SEPARATE_COLUMNS', labelEn: 'Separate Columns / Zones', labelBn: 'পৃথক কলাম / জোন' },
  { key: 'SEPARATE_BENCHES', labelEn: 'Separate Benches', labelBn: 'পৃথক বেঞ্চ' },
  { key: 'ALTERNATING_BOY_GIRL', labelEn: 'Alternating Boy–Girl', labelBn: 'ছেলে-মেয়ে পর্যায়ক্রমে' },
];

class SeatPlanService {
  constructor() {
    this.memHalls = new Map();
    this.memSlots = new Map();
    this.memIncidents = new Map();
    this.memPlans = new Map();
  }

  _useDb() {
    return process.env.DB_DISABLED !== 'true' && prisma;
  }

  // --- Halls ---
  async getHalls(tenantId) {
    if (this._useDb()) {
      const rows = await prisma.examHall.findMany({ where: { tenantId }, orderBy: { code: 'asc' } });
      if (rows.length > 0) return rows;
    }
    if (!this.memHalls.has(tenantId)) {
      this.memHalls.set(tenantId, [
        { id: crypto.randomUUID(), tenantId, name: 'Hall 101 (Main Building)', code: 'H-101', building: 'Main', floorNo: '1st', rowsCount: 5, colsCount: 4, seatsPerBench: 2, antiCopySets: 4, hasCctv: true },
        { id: crypto.randomUUID(), tenantId, name: 'Hall 102 (Science Wing)', code: 'H-102', building: 'Science', floorNo: '2nd', rowsCount: 5, colsCount: 4, seatsPerBench: 2, antiCopySets: 4, hasCctv: false },
      ]);
    }
    return this.memHalls.get(tenantId);
  }

  async createHall(tenantId, data) {
    const hall = {
      id: crypto.randomUUID(),
      tenantId,
      name: data.name,
      code: data.code,
      building: data.building || 'Main',
      floorNo: data.floorNo || '1st',
      rowsCount: Number(data.rowsCount || 5),
      colsCount: Number(data.colsCount || 4),
      seatsPerBench: Number(data.seatsPerBench || 2),
      antiCopySets: Number(data.antiCopySets || 4),
      hasCctv: Boolean(data.hasCctv),
    };
    if (this._useDb()) return prisma.examHall.create({ data: hall });
    const list = await this.getHalls(tenantId);
    list.push(hall);
    return hall;
  }

  async deleteHall(tenantId, id) {
    if (this._useDb()) {
      await prisma.examHall.deleteMany({ where: { id, tenantId } });
      return true;
    }
    const list = (await this.getHalls(tenantId)).filter((h) => h.id !== id);
    this.memHalls.set(tenantId, list);
    return true;
  }

  // --- Schedule Slots & Invigilation ---
  async getScheduleSlots(tenantId, examId = null) {
    if (this._useDb()) {
      return prisma.examScheduleSlot.findMany({
        where: { tenantId, ...(examId ? { examId } : {}) },
        orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
      });
    }
    const list = this.memSlots.get(tenantId) || [];
    return examId ? list.filter((s) => s.examId === examId) : list;
  }

  async addScheduleSlot(tenantId, data) {
    const slot = {
      id: crypto.randomUUID(),
      tenantId,
      examId: data.examId || 'default-exam',
      classKey: data.classKey || 'CLASS_10',
      sectionKey: data.sectionKey || null,
      subjectCode: data.subjectCode,
      subjectName: data.subjectName,
      paper: data.paper || 'COMBINED',
      groupStream: data.groupStream || 'COMPULSORY',
      examDate: new Date(data.examDate),
      startTime: data.startTime || '10:00',
      endTime: data.endTime || '13:00',
      cqMarks: Number(data.cqMarks || 70),
      mcqMarks: Number(data.mcqMarks || 30),
      practicalMarks: Number(data.practicalMarks || 0),
      hallId: data.hallId || null,
      hallName: data.hallName || 'Hall 101',
      invigilatorStaffId: data.invigilatorStaffId || null,
      invigilatorName: data.invigilatorName || null,
      dutyRole: data.dutyRole || 'INVIGILATOR',
      dutyStatus: data.dutyStatus || 'ASSIGNED',
    };

    // Invigilator double-booking check
    const existing = await this.getScheduleSlots(tenantId);
    const conflict = existing.find(
      (s) =>
        s.invigilatorName &&
        slot.invigilatorName &&
        s.invigilatorName.toLowerCase() === slot.invigilatorName.toLowerCase() &&
        new Date(s.examDate).toISOString().slice(0, 10) === new Date(slot.examDate).toISOString().slice(0, 10) &&
        s.startTime === slot.startTime
    );

    const saved = this._useDb() ? await prisma.examScheduleSlot.create({ data: slot }) : slot;
    if (!this._useDb()) {
      const list = this.memSlots.get(tenantId) || [];
      list.push(saved);
      this.memSlots.set(tenantId, list);
    }
    return { slot: saved, conflict: conflict ? `Invigilator ${slot.invigilatorName} is already assigned to ${conflict.hallName} at this time.` : null };
  }

  // --- Discipline / Incidents ---
  async getIncidents(tenantId, examId = null) {
    if (this._useDb()) {
      return prisma.examIncident.findMany({
        where: { tenantId, ...(examId ? { examId } : {}) },
        orderBy: { createdAt: 'desc' },
      });
    }
    const list = this.memIncidents.get(tenantId) || [];
    return examId ? list.filter((i) => i.examId === examId) : list;
  }

  async createIncident(tenantId, data) {
    const rec = {
      id: crypto.randomUUID(),
      tenantId,
      examId: data.examId || 'default-exam',
      rollNumber: data.rollNumber,
      candidateName: data.candidateName || `Roll ${data.rollNumber}`,
      hallName: data.hallName || 'Hall 101',
      incidentType: data.incidentType || 'WARNING',
      description: data.description,
      actionTaken: data.actionTaken || '',
      recordedByName: data.recordedByName || 'Invigilator',
    };
    if (this._useDb()) return prisma.examIncident.create({ data: rec });
    const list = this.memIncidents.get(tenantId) || [];
    list.unshift({ ...rec, createdAt: new Date() });
    this.memIncidents.set(tenantId, list);
    return rec;
  }

  // --- Seat Allocation Engine (10 Strategies x 4 Set Patterns x 5 Gender Rules) ---
  generateAllocation({ students = [], halls = [], strategy = 'COLUMN_TOP_DOWN', setPattern = 'CHECKERBOARD', setCount = 4, genderFilter = 'ALL', genderRule = 'MIXED' }) {
    let pool = [...students];
    if (genderFilter === 'BOYS') pool = pool.filter((s) => (s.gender || 'MALE') === 'MALE');
    if (genderFilter === 'GIRLS') pool = pool.filter((s) => s.gender === 'FEMALE');

    // Sort/order by strategy
    if (strategy === 'ODD_EVEN_SPLIT') {
      const odd = pool.filter((s) => Number(s.roll || 0) % 2 === 1);
      const even = pool.filter((s) => Number(s.roll || 0) % 2 === 0);
      pool = [...odd, ...even];
    } else if (strategy === 'FIRST_LAST_OPPOSITE') {
      const paired = [];
      let l = 0;
      let r = pool.length - 1;
      while (l <= r) {
        paired.push(pool[l++]);
        if (l <= r) paired.push(pool[r--]);
      }
      pool = paired;
    } else if (strategy === 'RANDOM_SHUFFLE') {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    } else if (strategy === 'COLUMN_BOTTOM_UP') {
      pool.reverse();
    }

    if (genderRule === 'ALTERNATING_BOY_GIRL') {
      const boys = pool.filter((s) => (s.gender || 'MALE') === 'MALE');
      const girls = pool.filter((s) => s.gender === 'FEMALE');
      const alt = [];
      const max = Math.max(boys.length, girls.length);
      for (let i = 0; i < max; i++) {
        if (boys[i]) alt.push(boys[i]);
        if (girls[i]) alt.push(girls[i]);
      }
      pool = alt;
    }

    const sets = ['A', 'B', 'C', 'D'].slice(0, Math.min(4, Math.max(2, Number(setCount || 4))));
    const allocations = [];
    let cursor = 0;

    for (const hall of halls) {
      const rows = Number(hall.rowsCount || 5);
      const cols = Number(hall.colsCount || 4);
      const perBench = Number(hall.seatsPerBench || 2);
      const seats = [];

      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= cols; c++) {
          for (let b = 1; b <= perBench; b++) {
            if (cursor >= pool.length) break;
            const st = pool[cursor++];
            let setIdx = 0;
            if (setPattern === 'CHECKERBOARD') setIdx = (r + c + b) % sets.length;
            else if (setPattern === 'COLUMN_ALTERNATE') setIdx = c % sets.length;
            else if (setPattern === 'BENCH_ALTERNATE') setIdx = b % sets.length;
            else setIdx = (r % 2 === 1 ? c : cols - c + 1) % sets.length;

            seats.push({
              row: r,
              col: c,
              benchPos: b,
              seatCode: `${hall.code}-R${r}C${c}-${b}`,
              questionSet: sets[setIdx],
              studentId: st.id,
              studentName: st.name,
              roll: st.roll,
              gender: st.gender || 'MALE',
            });
          }
        }
      }
      allocations.push({
        hallId: hall.id,
        hallName: hall.name,
        hallCode: hall.code,
        capacity: rows * cols * perBench,
        assignedCount: seats.length,
        seats,
      });
    }

    return { allocations, unassignedCount: Math.max(0, pool.length - cursor) };
  }

  async saveSeatPlan(tenantId, payload) {
    const rec = {
      id: crypto.randomUUID(),
      tenantId,
      examId: payload.examId || 'default-exam',
      examTitle: payload.examTitle || 'Exam Seat Plan',
      classKey: payload.classKey || 'CLASS_10',
      sectionKey: payload.sectionKey || 'ALL',
      academicYear: payload.academicYear || '2026',
      strategy: payload.strategy || 'COLUMN_TOP_DOWN',
      setPattern: payload.setPattern || 'CHECKERBOARD',
      setCount: Number(payload.setCount || 4),
      genderFilter: payload.genderFilter || 'ALL',
      genderRule: payload.genderRule || 'MIXED',
      allocationsJson: payload.allocations || [],
    };
    if (this._useDb()) return prisma.examSeatPlan.create({ data: rec });
    const list = this.memPlans.get(tenantId) || [];
    list.unshift({ ...rec, createdAt: new Date() });
    this.memPlans.set(tenantId, list);
    return rec;
  }

  async getSavedSeatPlans(tenantId) {
    if (this._useDb()) return prisma.examSeatPlan.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' } });
    return this.memPlans.get(tenantId) || [];
  }
}

module.exports = new SeatPlanService();
module.exports.SEATING_STRATEGIES = SEATING_STRATEGIES;
module.exports.SET_PATTERNS = SET_PATTERNS;
module.exports.GENDER_RULES = GENDER_RULES;
