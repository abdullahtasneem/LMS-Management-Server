/**
 * Academic Repository
 * Manages Classes / Marhalas, Sections, and Subjects with dynamic CRUD operations,
 * Live Student Enrollment Counts, and Safe Deletion Guards.
 */

const { prisma } = require('../config/database');
const { INSTITUTE_TYPES } = require('../config/constants');
const { toBanglaNumber } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Specialized seed templates per institution type
const SEED_ACADEMIC_DATA = {
  KINDERGARTEN_HIGH_SCHOOL: {
    branches: [
      { id: 'b-01', name: 'Main Campus', nameBn: 'মূল ক্যাম্পাস', code: 'MAIN', isMain: true },
      { id: 'b-02', name: 'Junior Campus', nameBn: 'জুনিয়র ক্যাম্পাস', code: 'JUN', isMain: false },
    ],
    shifts: [
      { id: 's-01', name: 'Morning Shift', nameBn: 'প্রভাতি শাখা', startTime: '07:30 AM', endTime: '11:45 AM' },
      { id: 's-02', name: 'Day Shift', nameBn: 'দিবা শাখা', startTime: '12:00 PM', endTime: '04:30 PM' },
    ],
    versions: [
      { id: 'v-01', name: 'Bangla Version', nameBn: 'বাংলা মাধ্যম' },
      { id: 'v-02', name: 'English Version', nameBn: 'ইংরেজি ভার্সন' },
    ],
    classes: [
      { id: 'c-01', name: 'Class 6', nameBn: 'ষষ্ঠ শ্রেণি', code: 'CLS-06', numericLevel: 6, status: 'ACTIVE' },
      { id: 'c-02', name: 'Class 7', nameBn: 'সপ্তম শ্রেণি', code: 'CLS-07', numericLevel: 7, status: 'ACTIVE' },
      { id: 'c-03', name: 'Class 8', nameBn: 'অষ্টম শ্রেণি', code: 'CLS-08', numericLevel: 8, status: 'ACTIVE' },
      { id: 'c-04', name: 'Class 9', nameBn: 'নবম শ্রেণি', code: 'CLS-09', numericLevel: 9, status: 'ACTIVE' },
      { id: 'c-05', name: 'Class 10', nameBn: 'দশম শ্রেণি (SSC)', code: 'CLS-10', numericLevel: 10, status: 'ACTIVE' },
    ],
    sections: [
      { id: 'sec-01', classId: 'c-05', className: 'Class 10', name: 'Padma (A)', nameBn: 'পদ্মা (ক)', shift: 'Morning Shift', capacity: 50, classTeacherName: 'মুহাম্মদ কামরুল হাসান' },
      { id: 'sec-02', classId: 'c-05', className: 'Class 10', name: 'Meghna (B)', nameBn: 'মেঘনা (খ)', shift: 'Day Shift', capacity: 50, classTeacherName: 'ফারহানা চৌধুরী' },
      { id: 'sec-03', classId: 'c-01', className: 'Class 6', name: 'Jamuna (A)', nameBn: 'যমুনা (ক)', shift: 'Morning Shift', capacity: 45, classTeacherName: 'মুহাম্মদ কামরুল হাসান' },
    ],
    subjects: [
      { id: 'sub-01', classId: 'c-05', className: 'Class 10', name: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', code: '101', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'General', teacherName: 'ফারহানা চৌধুরী' },
      { id: 'sub-02', classId: 'c-05', className: 'Class 10', name: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', code: '107', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'General', teacherName: 'ফারহানা চৌধুরী' },
      { id: 'sub-03', classId: 'c-05', className: 'Class 10', name: 'General Mathematics', nameBn: 'সাধারণ গণিত', code: '109', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'General', teacherName: 'মুহাম্মদ কামরুল হাসান' },
      { id: 'sub-04', classId: 'c-05', className: 'Class 10', name: 'Higher Mathematics', nameBn: 'উচ্চতর গণিত', code: '126', type: 'OPTIONAL', fullMarks: 100, passMarks: 33, cqMarks: 50, mcqMarks: 25, practicalMarks: 25, department: 'Science', teacherName: 'মুহাম্মদ কামরুল হাসান' },
      { id: 'sub-05', classId: 'c-05', className: 'Class 10', name: 'Physics', nameBn: 'পদার্থবিজ্ঞান', code: '136', type: 'PRACTICAL', fullMarks: 100, passMarks: 33, cqMarks: 50, mcqMarks: 25, practicalMarks: 25, department: 'Science', teacherName: 'মুহাম্মদ কামরুল হাসান' },
      { id: 'sub-06', classId: 'c-05', className: 'Class 10', name: 'ICT', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '154', type: 'COMPULSORY', fullMarks: 50, passMarks: 17, cqMarks: 0, mcqMarks: 25, practicalMarks: 25, department: 'General', teacherName: 'ফারহানা চৌধুরী' },
    ],
    stats: {
      totalStudents: 619,
      totalTeachers: 38,
      attendanceRateToday: 94.6,
      feesCollectedThisMonth: 845000,
      activeSections: 13,
    },
  },

  COLLEGE: {
    branches: [
      { id: 'bc-01', name: 'Central Campus', nameBn: 'কেন্দ্রীয় ক্যাম্পাস', code: 'COL-CENTRAL', isMain: true },
    ],
    shifts: [
      { id: 'sc-01', name: 'Day Shift', nameBn: 'দিবা শাখা', startTime: '08:30 AM', endTime: '02:00 PM' },
    ],
    versions: [
      { id: 'vc-01', name: 'Bangla Medium', nameBn: 'বাংলা মাধ্যম' },
      { id: 'vc-02', name: 'English Version', nameBn: 'ইংরেজি ভার্সন' },
    ],
    classes: [
      { id: 'cc-01', name: 'HSC 1st Year (XI)', nameBn: 'একাদশ শ্রেণি (১ম বর্ষ)', code: 'HSC-1', numericLevel: 11, status: 'ACTIVE', isCollegeLevel: true },
      { id: 'cc-02', name: 'HSC 2nd Year (XII)', nameBn: 'দ্বাদশ শ্রেণি (২য় বর্ষ)', code: 'HSC-2', numericLevel: 12, status: 'ACTIVE', isCollegeLevel: true },
    ],
    departments: [
      { name: 'Science', nameBn: 'বিজ্ঞান বিভাগ', code: 'SCI', count: 350 },
      { name: 'Business Studies', nameBn: 'ব্যবসায় শিক্ষা বিভাগ', code: 'BUS', count: 260 },
      { name: 'Humanities', nameBn: 'মানবিক বিভাগ', code: 'HUM', count: 195 },
    ],
    sections: [
      { id: 'sec-sci-a', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'Science-A', nameBn: 'বিজ্ঞান-ক', shift: 'Day Shift', capacity: 60, classTeacherName: 'প্রফেসর শাহরিয়ার আলম' },
      { id: 'sec-bus-a', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'Business-A', nameBn: 'ব্যবসায় শিক্ষা-ক', shift: 'Day Shift', capacity: 60, classTeacherName: 'ড. ফাহমিদা রহমান' },
      { id: 'sec-hum-a', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'Humanities-A', nameBn: 'মানবিক-ক', shift: 'Day Shift', capacity: 60, classTeacherName: 'প্রফেসর শাহরিয়ার আলম' },
    ],
    subjects: [
      { id: 'csub-01', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'Bangla (HSC)', nameBn: 'বাংলা (একাদশ-দ্বাদশ)', code: '101', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'General', teacherName: 'ড. ফাহমিদা রহমান' },
      { id: 'csub-02', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'English (HSC)', nameBn: 'ইংরেজি', code: '107', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'General', teacherName: 'ড. ফাহমিদা রহমান' },
      { id: 'csub-03', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'Physics 1st Paper', nameBn: 'পদার্থবিজ্ঞান ১ম পত্র', code: '174', type: 'PRACTICAL', fullMarks: 100, passMarks: 33, cqMarks: 50, mcqMarks: 25, practicalMarks: 25, department: 'Science', teacherName: 'প্রফেসর শাহরিয়ার আলম' },
      { id: 'csub-04', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'Chemistry 1st Paper', nameBn: 'রসায়ন ১ম পত্র', code: '176', type: 'PRACTICAL', fullMarks: 100, passMarks: 33, cqMarks: 50, mcqMarks: 25, practicalMarks: 25, department: 'Science', teacherName: 'ড. ফাহমিদা রহমান' },
      { id: 'csub-05', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'Biology 1st Paper', nameBn: 'জীববিজ্ঞান ১ম পত্র', code: '178', type: 'OPTIONAL', fullMarks: 100, passMarks: 33, cqMarks: 50, mcqMarks: 25, practicalMarks: 25, department: 'Science', teacherName: 'প্রফেসর শাহরিয়ার আলম' },
      { id: 'csub-06', classId: 'cc-01', className: 'HSC 1st Year (XI)', name: 'Higher Math 1st Paper', nameBn: 'উচ্চতর গণিত ১ম পত্র', code: '265', type: 'OPTIONAL', fullMarks: 100, passMarks: 33, cqMarks: 50, mcqMarks: 25, practicalMarks: 25, department: 'Science', teacherName: 'প্রফেসর শাহরিয়ার আলম' },
    ],
    stats: {
      totalStudents: 805,
      totalTeachers: 52,
      attendanceRateToday: 91.2,
      feesCollectedThisMonth: 1280000,
      activeSections: 11,
    },
  },

  ALIA_MADRASA: {
    branches: [
      { id: 'ba-01', name: 'Central Complex', nameBn: 'কেন্দ্রীয় কমপ্লেক্স', code: 'ALIA-CENTRAL', isMain: true },
    ],
    shifts: [
      { id: 'sa-01', name: 'Morning/Day Shift', nameBn: 'প্রভাতি/দিবা শাখা', startTime: '08:00 AM', endTime: '01:30 PM' },
    ],
    versions: [
      { id: 'va-01', name: 'Madrasa Board Standard', nameBn: 'বাংলাদেশ মাদ্রাসা শিক্ষাবোর্ড কারিকুলাম' },
    ],
    classes: [
      { id: 'ca-01', name: 'Ibtedayi 5', nameBn: 'ইবতেদায়ি ৫ম শ্রেণি', code: 'IBT-5', numericLevel: 5, status: 'ACTIVE' },
      { id: 'ca-02', name: 'Dakhil 9', nameBn: 'দাখিল ৯ম শ্রেণি', code: 'DAK-9', numericLevel: 9, status: 'ACTIVE' },
      { id: 'ca-03', name: 'Dakhil 10', nameBn: 'দাখিল ১০ম শ্রেণি', code: 'DAK-10', numericLevel: 10, status: 'ACTIVE' },
      { id: 'ca-04', name: 'Alim 1st Year', nameBn: 'আলিম ১ম বর্ষ', code: 'ALM-1', numericLevel: 11, status: 'ACTIVE' },
      { id: 'ca-05', name: 'Fazil / Kamil', nameBn: 'ফাজিল ও কামিল', code: 'KML-1', numericLevel: 13, status: 'ACTIVE' },
    ],
    sections: [
      { id: 'sec-alia-10a', classId: 'ca-03', className: 'Dakhil 10', name: 'Al-Farooq', nameBn: 'আল-ফারুক', shift: 'Morning/Day Shift', capacity: 40, classTeacherName: 'মাওলানা আব্দুল কুদ্দুস' },
      { id: 'sec-alia-9a', classId: 'ca-02', className: 'Dakhil 9', name: 'Al-Khansa', nameBn: 'আল-খানসা (বালিকা শাখা)', shift: 'Morning/Day Shift', capacity: 40, classTeacherName: 'মাওলানা আব্দুল কুদ্দুস' },
    ],
    subjects: [
      { id: 'asub-01', classId: 'ca-03', className: 'Dakhil 10', name: 'Quran Mazid & Tajweed', nameBn: 'কুরআন মাজীদ ও তাজবীদ', code: '101-M', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'Arabic/Islamic', teacherName: 'মাওলানা আব্দুল কুদ্দুস' },
      { id: 'asub-02', classId: 'ca-03', className: 'Dakhil 10', name: 'Hadith Sharif & Fiqh', nameBn: 'হাদীস শরীফ ও ফিক্বহ', code: '102-M', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'Arabic/Islamic', teacherName: 'মাওলানা আব্দুল কুদ্দুস' },
      { id: 'asub-03', classId: 'ca-03', className: 'Dakhil 10', name: 'Arabic 1st Paper', nameBn: 'আরবি ১ম পত্র', code: '103-M', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'Arabic/Islamic', teacherName: 'মাওলানা আব্দুল কুদ্দুস' },
      { id: 'asub-04', classId: 'ca-03', className: 'Dakhil 10', name: 'Bangla', nameBn: 'বাংলা', code: '106-M', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'General', teacherName: 'মাওলানা আব্দুল কুদ্দুস' },
      { id: 'asub-05', classId: 'ca-03', className: 'Dakhil 10', name: 'General Mathematics', nameBn: 'সাধারণ গণিত', code: '108-M', type: 'COMPULSORY', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, practicalMarks: 0, department: 'General', teacherName: 'মাওলানা আব্দুল কুদ্দুস' },
    ],
    stats: {
      totalStudents: 374,
      totalTeachers: 26,
      attendanceRateToday: 95.8,
      feesCollectedThisMonth: 412000,
      activeSections: 8,
    },
  },

  QAWMI_MADRASA: {
    branches: [
      { id: 'bq-01', name: 'Darul Uloom Central Campus', nameBn: 'দারুল উলূম মূল ভবন', code: 'DAR-01', isMain: true },
      { id: 'bq-02', name: 'Hifz Branch', nameBn: 'হিফজুল কুরআন শাখা', code: 'HIFZ-01', isMain: false },
    ],
    shifts: [
      { id: 'sq-01', name: 'Shabanah wa Nahariyyah (Residential)', nameBn: 'আবাসিক ও অনাবাসিক পূর্ণ সময়', startTime: '04:30 AM (Fajr)', endTime: '10:00 PM (Isha)' },
    ],
    versions: [
      { id: 'vq-01', name: 'Darse Nizami (Arabic/Urdu/Bangla)', nameBn: 'দরসে নিজামী নেসাব' },
    ],
    classes: [
      { id: 'c-hifz', name: 'Hifzul Quran', nameBn: 'হিফজুল কুরআন বিভাগ', code: 'MAR-HIFZ', numericLevel: 1, status: 'ACTIVE', isQawmiMarhala: true, isHifzClass: true },
      { id: 'cq-02', name: 'Nazera', nameBn: 'নাজেরা বিভাগ', code: 'MAR-NAZ', numericLevel: 2, status: 'ACTIVE', isQawmiMarhala: true },
      { id: 'cq-03', name: 'Mizan & Munshaib', nameBn: 'মীযান ও মুনশাআব', code: 'MAR-MIZ', numericLevel: 3, status: 'ACTIVE', isQawmiMarhala: true },
      { id: 'cq-04', name: 'Nahw-e-Mir', nameBn: 'নাহবেমীর জামাত', code: 'MAR-NAHW', numericLevel: 4, status: 'ACTIVE', isQawmiMarhala: true },
      { id: 'cq-05', name: 'Hidayatun Nahw', nameBn: 'হেদায়াতুন্নাহব জামাত', code: 'MAR-HID', numericLevel: 5, status: 'ACTIVE', isQawmiMarhala: true },
      { id: 'cq-10', name: 'Mishkat Sharif', nameBn: 'মেশকাত জামাত (ফযীলত)', code: 'MAR-MSH', numericLevel: 10, status: 'ACTIVE', isQawmiMarhala: true },
      { id: 'cq-11', name: 'Dawra-e-Hadith (Takmil)', nameBn: 'দাওরায়ে হাদীস (মাস্টার্স সমমান)', code: 'MAR-TAK', numericLevel: 11, status: 'ACTIVE', isQawmiMarhala: true },
    ],
    sections: [
      { id: 'sec-hifz-a', classId: 'c-hifz', className: 'Hifzul Quran', name: 'Halqa 1', nameBn: 'হলকা ১ (উস্তাদ ক্বারী আনোয়ার)', shift: 'Residential (আবাসিক)', capacity: 25, classTeacherName: 'মাওলানা ক্বারী এনামুল হাসান' },
      { id: 'sec-hifz-b', classId: 'c-hifz', className: 'Hifzul Quran', name: 'Halqa 2', nameBn: 'হলকা ২ (উস্তাদ হাফেজ জুবায়ের)', shift: 'Residential (আবাসিক)', capacity: 25, classTeacherName: 'মাওলানা ক্বারী এনামুল হাসান' },
    ],
    subjects: [
      { id: 'qsub-01', classId: 'cq-11', className: 'Dawra-e-Hadith (Takmil)', name: 'Sahih al-Bukhari', nameBn: 'সহীহ বুখারী শরীফ', code: 'BUKHARI', type: 'COMPULSORY', fullMarks: 100, passMarks: 40, cqMarks: 80, mcqMarks: 0, practicalMarks: 20, department: 'Arabic/Islamic', teacherName: 'মাওলানা ক্বারী এনামুল হাসান' },
      { id: 'qsub-02', classId: 'cq-11', className: 'Dawra-e-Hadith (Takmil)', name: 'Sahih Muslim', nameBn: 'সহীহ মুসলিম শরীফ', code: 'MUSLIM', type: 'COMPULSORY', fullMarks: 100, passMarks: 40, cqMarks: 80, mcqMarks: 0, practicalMarks: 20, department: 'Arabic/Islamic', teacherName: 'মাওলানা ক্বারী এনামুল হাসান' },
      { id: 'qsub-03', classId: 'c-hifz', className: 'Hifzul Quran', name: 'Tajweed & Qiraat', nameBn: 'তাজবীদ ও ক্বিরাত', code: 'TAJWEED', type: 'PRACTICAL', fullMarks: 100, passMarks: 50, cqMarks: 0, mcqMarks: 0, practicalMarks: 100, department: 'Hifz & Qiraat', teacherName: 'মাওলানা ক্বারী এনামুল হাসান' },
    ],
    stats: {
      totalStudents: 444,
      totalTeachers: 22,
      attendanceRateToday: 98.4,
      feesCollectedThisMonth: 320000,
      activeSections: 14,
      hifzStudents: 85,
    },
  },
};

class AcademicRepository {
  constructor() {
    this.memoryClasses = [];
    this.memorySections = [];
    this.memorySubjects = [];
    this.initSeedStore();
  }

  /**
   * Initializes tenant-scoped academic structures for all 4 institution types
   */
  initSeedStore() {
    const tenantMapping = [
      { tenantId: 'ten-school-001', type: 'KINDERGARTEN_HIGH_SCHOOL' },
      { tenantId: 'ten-college-002', type: 'COLLEGE' },
      { tenantId: 'ten-alia-003', type: 'ALIA_MADRASA' },
      { tenantId: 'ten-qawmi-004', type: 'QAWMI_MADRASA' },
    ];

    tenantMapping.forEach(({ tenantId, type }) => {
      const data = SEED_ACADEMIC_DATA[type];
      if (!data) return;

      // Seed Classes
      (data.classes || []).forEach(c => {
        this.memoryClasses.push({
          ...c,
          tenantId,
          status: c.status || 'ACTIVE',
          description: c.description || `${c.nameBn || c.name} একাডেমিক পাঠ্যক্রম`,
          createdAt: new Date('2026-01-01'),
          updatedAt: new Date('2026-01-01'),
        });
      });

      // Seed Sections
      (data.sections || []).forEach(s => {
        this.memorySections.push({
          ...s,
          tenantId,
          status: s.status || 'ACTIVE',
          createdAt: new Date('2026-01-01'),
          updatedAt: new Date('2026-01-01'),
        });
      });

      // Seed Subjects
      (data.subjects || []).forEach(sub => {
        this.memorySubjects.push({
          ...sub,
          tenantId,
          status: sub.status || 'ACTIVE',
          cqMarks: sub.cqMarks !== undefined ? sub.cqMarks : 70,
          mcqMarks: sub.mcqMarks !== undefined ? sub.mcqMarks : 30,
          practicalMarks: sub.practicalMarks !== undefined ? sub.practicalMarks : 0,
          createdAt: new Date('2026-01-01'),
          updatedAt: new Date('2026-01-01'),
        });
      });
    });
  }

  // --- Dynamic Live Student Enrollment Count Helpers ---

  /**
   * Computes live active students count for a class in a given tenant
   */
  async getStudentCountForClass(tenantId, classId) {
    try {
      if (prisma && prisma.studentEnrollment && process.env.DB_DISABLED !== 'true') {
        return await prisma.studentEnrollment.count({
          where: { tenantId, classId, status: 'ACTIVE' },
        });
      }
    } catch (err) {
      // Use in-memory student repo
    }

    try {
      const _studentRepository_mod = require('./student.repository');

      const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
      const students = (studentRepository.memoryStudents || []).filter(s => s.tenantId === tenantId);
      let count = 0;
      students.forEach(s => {
        if (Array.isArray(s.enrollments) && s.enrollments.some(e => e.classId === classId && e.status !== 'INACTIVE')) {
          count++;
        }
      });
      return count;
    } catch (err) {
      return 0;
    }
  }

  /**
   * Computes live active students count for a section in a given tenant
   */
  async getStudentCountForSection(tenantId, sectionId) {
    try {
      if (prisma && prisma.studentEnrollment && process.env.DB_DISABLED !== 'true') {
        return await prisma.studentEnrollment.count({
          where: { tenantId, sectionId, status: 'ACTIVE' },
        });
      }
    } catch (err) {
      // In-memory fallback
    }

    try {
      const _studentRepository_mod = require('./student.repository');

      const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
      const students = (studentRepository.memoryStudents || []).filter(s => s.tenantId === tenantId);
      let count = 0;
      students.forEach(s => {
        if (Array.isArray(s.enrollments) && s.enrollments.some(e => e.sectionId === sectionId && e.status !== 'INACTIVE')) {
          count++;
        }
      });
      return count;
    } catch (err) {
      return 0;
    }
  }

  // --- Classes / Marhalas CRUD ---

  /**
   * Retrieves all classes with live student counts and sections
   */
  async getClassesWithStudentCount(tenantId, instituteType = null) {
    let classes = this.memoryClasses.filter(c => c.tenantId === tenantId && c.status !== 'DELETED');

    // If tenant has no custom memory classes yet, initialize from seed template
    if (classes.length === 0) {
      const typeKey = instituteType || INSTITUTE_TYPES.KINDERGARTEN_HIGH_SCHOOL;
      const seed = SEED_ACADEMIC_DATA[typeKey] || SEED_ACADEMIC_DATA.KINDERGARTEN_HIGH_SCHOOL;
      (seed.classes || []).forEach(c => {
        const item = {
          ...c,
          tenantId,
          status: 'ACTIVE',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        this.memoryClasses.push(item);
        classes.push(item);
      });
    }

    // Populate live student counts and section lists
    const enriched = await Promise.all(
      classes.map(async c => {
        const studentCount = await this.getStudentCountForClass(tenantId, c.id);
        const sections = this.memorySections.filter(s => s.tenantId === tenantId && s.classId === c.id && s.status !== 'DELETED');
        return {
          ...c,
          studentCount,
          studentCountBn: toBanglaNumber(studentCount),
          sectionsCount: sections.length,
          sectionsCountBn: toBanglaNumber(sections.length),
          sections,
        };
      })
    );

    // Sort by numericLevel ascending
    enriched.sort((a, b) => (Number(a.numericLevel) || 0) - (Number(b.numericLevel) || 0));
    return enriched;
  }

  async findClassById(tenantId, classId) {
    return this.memoryClasses.find(c => c.tenantId === tenantId && c.id === classId && c.status !== 'DELETED') || null;
  }

  async createClass(tenantId, data) {
    const id = data.id || `cls-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const numericLevel = parseInt(data.numericLevel, 10) || 1;
    const code = (data.code || `CLS-${numericLevel}`).toUpperCase().trim();

    // Check code uniqueness within tenant
    const existing = this.memoryClasses.find(c => c.tenantId === tenantId && c.code === code && c.status !== 'DELETED');
    if (existing) {
      throw new Error(`শ্রেণি কোড '${code}' ইতিমধ্যে ব্যবহৃত হয়েছে। নতুন বা ইউনিক কোড প্রদান করুন।`);
    }

    const newClass = {
      id,
      tenantId,
      name: data.name?.trim() || `Class ${numericLevel}`,
      nameBn: data.nameBn?.trim() || data.name?.trim() || `শ্রেণি ${numericLevel}`,
      code,
      numericLevel,
      description: data.description?.trim() || '',
      isCollegeLevel: Boolean(data.isCollegeLevel),
      isQawmiMarhala: Boolean(data.isQawmiMarhala),
      isHifzClass: Boolean(data.isHifzClass),
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.memoryClasses.push(newClass);
    logger.info(`Class created: ${newClass.name} (${newClass.code}) for tenant ${tenantId}`);

    // If initial section was specified, create it too
    if (data.initialSectionName) {
      await this.createSection(tenantId, {
        classId: newClass.id,
        className: newClass.name,
        classNameBn: newClass.nameBn,
        name: data.initialSectionName,
        nameBn: data.initialSectionNameBn || data.initialSectionName,
        shift: data.initialSectionShift || 'Morning Shift',
        capacity: parseInt(data.initialSectionCapacity, 10) || 50,
      });
    }

    return newClass;
  }

  async updateClass(tenantId, classId, data) {
    const cls = await this.findClassById(tenantId, classId);
    if (!cls) throw new Error('শ্রেণি খুঁজে পাওয়া যায়নি');

    if (data.name) cls.name = data.name.trim();
    if (data.nameBn) cls.nameBn = data.nameBn.trim();
    if (data.code) cls.code = data.code.trim().toUpperCase();
    if (data.numericLevel !== undefined) cls.numericLevel = parseInt(data.numericLevel, 10) || cls.numericLevel;
    if (data.description !== undefined) cls.description = data.description.trim();
    if (data.status !== undefined) cls.status = data.status;
    if (data.isCollegeLevel !== undefined) cls.isCollegeLevel = Boolean(data.isCollegeLevel);
    if (data.isQawmiMarhala !== undefined) cls.isQawmiMarhala = Boolean(data.isQawmiMarhala);
    if (data.isHifzClass !== undefined) cls.isHifzClass = Boolean(data.isHifzClass);

    cls.updatedAt = new Date();

    // Also update parent class name across child sections & subjects
    this.memorySections.forEach(s => {
      if (s.tenantId === tenantId && s.classId === classId) {
        s.className = cls.name;
        s.classNameBn = cls.nameBn;
      }
    });
    this.memorySubjects.forEach(sub => {
      if (sub.tenantId === tenantId && sub.classId === classId) {
        sub.className = cls.name;
      }
    });

    logger.info(`Class updated: ${cls.name} (${cls.code}) for tenant ${tenantId}`);
    return cls;
  }

  /**
   * Safe-Delete Guard for Classes
   * Prevents deletion if active students are currently enrolled, or allows archiving.
   */
  async deleteClass(tenantId, classId, options = {}) {
    const cls = await this.findClassById(tenantId, classId);
    if (!cls) throw new Error('শ্রেণি খুঁজে পাওয়া যায়নি');

    const studentCount = await this.getStudentCountForClass(tenantId, classId);

    // Safe-Delete Protection
    if (studentCount > 0 && !options.force && !options.archive) {
      return {
        success: false,
        blocked: true,
        studentCount,
        message: `এই শ্রেণিতে ${toBanglaNumber(studentCount)} জন শিক্ষার্থী সক্রিয়ভাবে তালিকাভুক্ত রয়েছে। সরাসরি মুছে ফেলা সম্ভব নয়। অনুগ্রহ করে শিক্ষার্থীদের অন্য শ্রেণিতে স্থানান্তর করুন অথবা আর্কাইভ করুন।`,
        messageEn: `Cannot delete class '${cls.name}'. ${studentCount} active student(s) currently enrolled. Please transfer students or archive the class instead.`,
      };
    }

    if (options.archive) {
      cls.status = 'ARCHIVED';
      cls.updatedAt = new Date();
      return {
        success: true,
        archived: true,
        message: `'${cls.nameBn || cls.name}' শ্রেণিটি সফলভাবে আর্কাইভ করা হয়েছে।`,
        messageEn: `Class '${cls.name}' has been archived successfully.`,
      };
    }

    // Safe to delete
    cls.status = 'DELETED';
    cls.updatedAt = new Date();

    // Also remove associated empty sections
    this.memorySections.forEach(s => {
      if (s.tenantId === tenantId && s.classId === classId) {
        s.status = 'DELETED';
      }
    });

    logger.info(`Class deleted: ${cls.name} (${cls.id}) for tenant ${tenantId}`);
    return {
      success: true,
      deleted: true,
      message: `'${cls.nameBn || cls.name}' শ্রেণিটি সফলভাবে মুছে ফেলা হয়েছে।`,
      messageEn: `Class '${cls.name}' deleted successfully.`,
    };
  }

  // --- Sections CRUD ---

  async getSectionsWithStudentCount(tenantId, classId = null) {
    let sections = this.memorySections.filter(s => s.tenantId === tenantId && s.status !== 'DELETED');
    if (classId) {
      sections = sections.filter(s => s.classId === classId);
    }

    const enriched = await Promise.all(
      sections.map(async s => {
        const studentCount = await this.getStudentCountForSection(tenantId, s.id);
        const parentClass = await this.findClassById(tenantId, s.classId);
        return {
          ...s,
          className: parentClass ? parentClass.name : s.className,
          classNameBn: parentClass ? parentClass.nameBn : s.classNameBn,
          studentCount,
          studentCountBn: toBanglaNumber(studentCount),
        };
      })
    );

    return enriched;
  }

  async findSectionById(tenantId, sectionId) {
    return this.memorySections.find(s => s.tenantId === tenantId && s.id === sectionId && s.status !== 'DELETED') || null;
  }

  async createSection(tenantId, data) {
    const parentClass = await this.findClassById(tenantId, data.classId);
    if (!parentClass) throw new Error('নির্ধারিত শ্রেণি পাওয়া যায়নি');

    const id = data.id || `sec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newSection = {
      id,
      tenantId,
      classId: parentClass.id,
      className: parentClass.name,
      classNameBn: parentClass.nameBn,
      name: data.name?.trim() || 'A',
      nameBn: data.nameBn?.trim() || data.name?.trim() || 'ক',
      shift: data.shift || 'Morning Shift',
      capacity: parseInt(data.capacity, 10) || 50,
      classTeacherId: data.classTeacherId || null,
      classTeacherName: data.classTeacherName || '',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.memorySections.push(newSection);
    logger.info(`Section created: ${newSection.name} for class ${parentClass.name}`);
    return newSection;
  }

  async updateSection(tenantId, sectionId, data) {
    const section = await this.findSectionById(tenantId, sectionId);
    if (!section) throw new Error('সেকশন খুঁজে পাওয়া যায়নি');

    if (data.classId && data.classId !== section.classId) {
      const parentClass = await this.findClassById(tenantId, data.classId);
      if (parentClass) {
        section.classId = parentClass.id;
        section.className = parentClass.name;
        section.classNameBn = parentClass.nameBn;
      }
    }

    if (data.name) section.name = data.name.trim();
    if (data.nameBn) section.nameBn = data.nameBn.trim();
    if (data.shift) section.shift = data.shift;
    if (data.capacity !== undefined) section.capacity = parseInt(data.capacity, 10) || section.capacity;
    if (data.classTeacherId !== undefined) section.classTeacherId = data.classTeacherId;
    if (data.classTeacherName !== undefined) section.classTeacherName = data.classTeacherName;
    if (data.status !== undefined) section.status = data.status;

    section.updatedAt = new Date();
    logger.info(`Section updated: ${section.name} (${section.id})`);
    return section;
  }

  /**
   * Safe-Delete Guard for Sections
   */
  async deleteSection(tenantId, sectionId, options = {}) {
    const section = await this.findSectionById(tenantId, sectionId);
    if (!section) throw new Error('সেকশন খুঁজে পাওয়া যায়নি');

    const studentCount = await this.getStudentCountForSection(tenantId, sectionId);
    if (studentCount > 0 && !options.force) {
      return {
        success: false,
        blocked: true,
        studentCount,
        message: `এই সেকশনে ${toBanglaNumber(studentCount)} জন শিক্ষার্থী তালিকাভুক্ত রয়েছে। সরাসরি মুছে ফেলা যাবে না। শিক্ষার্থীদের অন্য সেকশনে স্থানান্তর করুন।`,
        messageEn: `Cannot delete section '${section.name}'. ${studentCount} active student(s) currently assigned.`,
      };
    }

    section.status = 'DELETED';
    section.updatedAt = new Date();

    logger.info(`Section deleted: ${section.name} (${section.id})`);
    return {
      success: true,
      deleted: true,
      message: `'${section.nameBn || section.name}' সেকশনটি সফলভাবে মুছে ফেলা হয়েছে।`,
      messageEn: `Section '${section.name}' deleted successfully.`,
    };
  }

  // --- Subjects & Teacher Assignment CRUD ---

  async getSubjectsWithDetails(tenantId, filters = {}) {
    let subjects = this.memorySubjects.filter(sub => sub.tenantId === tenantId && sub.status !== 'DELETED');

    if (filters.classId) {
      subjects = subjects.filter(sub => sub.classId === filters.classId);
    }
    if (filters.department) {
      subjects = subjects.filter(sub => sub.department === filters.department);
    }
    if (filters.type) {
      subjects = subjects.filter(sub => sub.type === filters.type);
    }

    return subjects.map(s => ({
      ...s,
      fullMarksBn: toBanglaNumber(s.fullMarks),
      passMarksBn: toBanglaNumber(s.passMarks),
      cqMarksBn: toBanglaNumber(s.cqMarks || 0),
      mcqMarksBn: toBanglaNumber(s.mcqMarks || 0),
      practicalMarksBn: toBanglaNumber(s.practicalMarks || 0),
    }));
  }

  async findSubjectById(tenantId, subjectId) {
    return this.memorySubjects.find(s => s.tenantId === tenantId && s.id === subjectId && s.status !== 'DELETED') || null;
  }

  async createSubject(tenantId, data) {
    const id = data.id || `sub-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const fullMarks = parseInt(data.fullMarks, 10) || 100;
    const passMarks = parseInt(data.passMarks, 10) || Math.round(fullMarks * 0.33);
    const cqMarks = data.cqMarks !== undefined ? (parseInt(data.cqMarks, 10) || 0) : (fullMarks >= 100 ? 70 : 0);
    const mcqMarks = data.mcqMarks !== undefined ? (parseInt(data.mcqMarks, 10) || 0) : (fullMarks >= 100 ? 30 : 0);
    const practicalMarks = parseInt(data.practicalMarks, 10) || 0;

    let className = 'All Classes';
    if (data.classId) {
      const cls = await this.findClassById(tenantId, data.classId);
      if (cls) className = cls.name;
    }

    const isElective = data.type === 'OPTIONAL' || data.isElective === true;
    const isPractical = data.type === 'PRACTICAL' || data.isPractical === true || practicalMarks > 0;

    const newSubject = {
      id,
      tenantId,
      classId: data.classId || null,
      className,
      name: data.name?.trim() || 'New Subject',
      nameBn: data.nameBn?.trim() || data.name?.trim() || 'নতুন বিষয়',
      code: (data.code || `SUB-${Date.now().toString().slice(-4)}`).toUpperCase().trim(),
      type: data.type || 'COMPULSORY', // 'COMPULSORY', 'OPTIONAL', 'PRACTICAL'
      isElective,
      isPractical,
      department: data.department || 'General',
      fullMarks,
      passMarks,
      cqMarks,
      mcqMarks,
      practicalMarks,
      teacherId: data.teacherId || null,
      teacherName: data.teacherName || '',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.memorySubjects.push(newSubject);
    logger.info(`Subject created: ${newSubject.name} (${newSubject.code}) for tenant ${tenantId}`);
    return newSubject;
  }

  async _resolveTeacherForTenant(tenantId, rawTeacherId) {
    if (rawTeacherId === undefined) return { provided: false };
    const cleanId = rawTeacherId ? String(rawTeacherId).trim() : null;
    if (!cleanId) return { provided: true, teacherId: null, teacherName: null };

    try {
      const _hrRepo_mod = require('./hr.repository');

      const hrRepo = _hrRepo_mod?.default || _hrRepo_mod;
      const staffList = await hrRepo.listStaff(tenantId);
      const stf = (staffList || []).find(
        (s) => s.id === cleanId || s.userId === cleanId || s.staffId === cleanId
      );
      if (stf) {
        return {
          provided: true,
          teacherId: cleanId,
          teacherName: stf.fullNameBn || stf.fullName || stf.staffName || null,
        };
      }
    } catch (_) {}

    try {
      const _userRepo_mod = require('./user.repository');

      const userRepo = _userRepo_mod?.default || _userRepo_mod;
      const usr = await userRepo.findById(cleanId);
      if (usr && usr.tenantId === tenantId) {
        return {
          provided: true,
          teacherId: cleanId,
          teacherName: usr.fullNameBn || usr.fullName || null,
        };
      }
    } catch (_) {}

    return { provided: true, teacherId: cleanId, teacherName: null };
  }

  async updateSubject(tenantId, subjectId, data) {
    const subject = await this.findSubjectById(tenantId, subjectId);
    if (!subject) throw new Error('বিষয়টি খুঁজে পাওয়া যায়নি');

    if (data.classId && data.classId !== subject.classId) {
      const cls = await this.findClassById(tenantId, data.classId);
      if (cls) {
        subject.classId = cls.id;
        subject.className = cls.name;
      }
    }

    if (data.name) subject.name = data.name.trim();
    if (data.nameBn) subject.nameBn = data.nameBn.trim();
    if (data.code) subject.code = data.code.trim().toUpperCase();
    if (data.type) subject.type = data.type;
    if (data.department) subject.department = data.department;
    if (data.fullMarks !== undefined) subject.fullMarks = parseInt(data.fullMarks, 10) || subject.fullMarks;
    if (data.passMarks !== undefined) subject.passMarks = parseInt(data.passMarks, 10) || subject.passMarks;
    if (data.cqMarks !== undefined) subject.cqMarks = parseInt(data.cqMarks, 10) || 0;
    if (data.mcqMarks !== undefined) subject.mcqMarks = parseInt(data.mcqMarks, 10) || 0;
    if (data.practicalMarks !== undefined) subject.practicalMarks = parseInt(data.practicalMarks, 10) || 0;

    const rawTeacherId = data.teacherId !== undefined ? data.teacherId
      : (data.teacher_id !== undefined ? data.teacher_id
      : (data.staff_id !== undefined ? data.staff_id : data.assignedTeacherId));

    const resolvedTeacher = await this._resolveTeacherForTenant(tenantId, rawTeacherId);
    if (resolvedTeacher.provided) {
      subject.teacherId = resolvedTeacher.teacherId;
      subject.teacherName = data.teacherName !== undefined
        ? (data.teacherName || null)
        : resolvedTeacher.teacherName;
    } else if (data.teacherName !== undefined) {
      subject.teacherName = data.teacherName || null;
    }

    if (data.status !== undefined) subject.status = data.status;

    subject.updatedAt = new Date();

    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.subject) {
      try {
        await prisma.subject.updateMany({
          where: { id: subjectId, tenantId },
          data: {
            name: subject.name,
            nameBn: subject.nameBn,
            code: subject.code,
            teacherId: subject.teacherId,
            fullMarks: subject.fullMarks,
            passMarks: subject.passMarks,
          },
        });
      } catch (err) {
        logger.debug('Prisma updateSubject fallback:', err.message);
      }
    }

    logger.info(`Subject updated: ${subject.name} (${subject.id}) teacherId=${subject.teacherId}`);
    return {
      ...subject,
      teacher: subject.teacherId ? { id: subject.teacherId, name: subject.teacherName } : null,
    };
  }

  async deleteSubject(tenantId, subjectId) {
    const subject = await this.findSubjectById(tenantId, subjectId);
    if (!subject) throw new Error('বিষয়টি খুঁজে পাওয়া যায়নি');

    subject.status = 'DELETED';
    subject.updatedAt = new Date();

    logger.info(`Subject deleted: ${subject.name} (${subject.id})`);
    return {
      success: true,
      deleted: true,
      message: `'${subject.nameBn || subject.name}' বিষয়টি সফলভাবে মুছে ফেলা হয়েছে।`,
      messageEn: `Subject '${subject.name}' deleted successfully.`,
    };
  }

  // --- Backwards-compatible methods for Dashboard & other services ---

  async getAcademicOverview(tenantId, instituteType) {
    const typeKey = instituteType || INSTITUTE_TYPES.KINDERGARTEN_HIGH_SCHOOL;
    const data = SEED_ACADEMIC_DATA[typeKey] || SEED_ACADEMIC_DATA.KINDERGARTEN_HIGH_SCHOOL;
    // Enrich with dynamic classes if available
    const liveClasses = await this.getClassesWithStudentCount(tenantId, instituteType);
    return {
      ...data,
      classes: liveClasses.length > 0 ? liveClasses : (data.classes || []),
    };
  }

  async getDashboardData(tenantId, instituteType) {
    return this.getAcademicOverview(tenantId, instituteType);
  }

  async getClasses(tenantId, instituteType) {
    return this.getClassesWithStudentCount(tenantId, instituteType);
  }

  async getSubjects(tenantId, instituteType) {
    return this.getSubjectsWithDetails(tenantId);
  }
}

export default new AcademicRepository();
