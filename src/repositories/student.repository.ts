/**
 * Student Repository
 * Tenant-scoped student persistence, ID code generator, and profile queries.
 */

import BaseRepository from './base.repository';
const { prisma } = require('../config/database');
const { INSTITUTE_TYPES } = require('../config/constants');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Initial seed students for all 4 institution types to guarantee immediate demonstration
const SEED_STUDENTS = [
  // 1. Kindergarten & High School (NCTB)
  {
    id: 'stu-school-001',
    tenantId: 'ten-school-001',
    studentIdCode: 'RMSC-2026-0001',
    studentEmail: 'tahmid.student@school.rizexems.com',
    avatarUrl: null,
    user: {
      fullName: 'Tahmidur Rahman',
      fullNameBn: 'তাহমিদুর রহমান',
      email: 'tahmid.student@school.rizexems.com',
      phone: '01712000001',
      avatarUrl: null, // Null to trigger male silhouette icon
      gender: 'MALE',
    },
    dateOfBirth: new Date('2011-04-12'),
    gender: 'MALE',
    bloodGroup: 'B_POSITIVE',
    birthRegNumber: '20111234567890123',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01819000001',
    presentAddress: 'House 14, Road 5, Dhanmondi, Dhaka',
    permanentAddress: 'Vill: Chandpur, Thana: Sadar, Dist: Chandpur',
    rfidCardNumber: 'RFID-RMSC-1001',
    biometricId: 'BIO-1001',
    previousSchool: 'Ideal Preparatory School',
    enrollments: [
      {
        id: 'enr-001',
        academicYearId: 'ay-2026',
        academicYearName: '2026',
        branchId: 'b-01',
        branchName: 'Main Campus',
        shiftId: 's-01',
        shiftName: 'Morning Shift',
        versionId: 'v-01',
        versionName: 'Bangla Version',
        classId: 'c-05',
        className: 'Class 10',
        classNameBn: 'দশম শ্রেণি (SSC)',
        sectionId: 'sec-01',
        sectionName: 'Padma (A)',
        rollNumber: 1,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Matiur Rahman',
        fatherNameBn: 'মতিউর রহমান',
        fatherPhone: '01819000001',
        fatherProfession: 'Govt. Officer',
        guardianEmail: 'matiur.guardian@school.rizexems.com',
        motherName: 'Nasrin Sultana',
        motherNameBn: 'নাসরিন সুলতানা',
        motherPhone: '01819000002',
        motherProfession: 'Teacher',
        monthlyIncome: 65000,
      },
    ],
    groupInfo: {
      stream: 'SCIENCE',
      streamBn: 'বিজ্ঞান বিভাগ',
      compulsoryElectives: ['Physics', 'Chemistry', 'Higher Mathematics'],
      fourthSubject: 'Biology',
    },
    attendanceSummary: {
      totalDays: 45,
      present: 43,
      absent: 1,
      late: 1,
      leave: 0,
      percentage: 95.5,
    },
  },
  {
    id: 'stu-school-002',
    tenantId: 'ten-school-001',
    studentIdCode: 'RMSC-2026-0002',
    studentEmail: 'afsana.student@school.rizexems.com',
    avatarUrl: null,
    user: {
      fullName: 'Afsana Mimi',
      fullNameBn: 'আফসানা মিমি',
      email: 'afsana.student@school.rizexems.com',
      phone: '01712000002',
      avatarUrl: null, // Null to trigger female silhouette icon
      gender: 'FEMALE',
    },
    dateOfBirth: new Date('2011-08-20'),
    gender: 'FEMALE',
    bloodGroup: 'O_POSITIVE',
    birthRegNumber: '20111234567890124',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01819000003',
    presentAddress: 'Road 8/A, Dhanmondi, Dhaka',
    rfidCardNumber: 'RFID-RMSC-1002',
    biometricId: 'BIO-1002',
    enrollments: [
      {
        id: 'enr-002',
        academicYearId: 'ay-2026',
        academicYearName: '2026',
        branchId: 'b-01',
        branchName: 'Main Campus',
        shiftId: 's-01',
        shiftName: 'Morning Shift',
        versionId: 'v-01',
        versionName: 'Bangla Version',
        classId: 'c-05',
        className: 'Class 10',
        classNameBn: 'দশম শ্রেণি (SSC)',
        sectionId: 'sec-01',
        sectionName: 'Padma (A)',
        rollNumber: 2,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Kamal Hossain',
        fatherNameBn: 'কামাল হোসেন',
        fatherPhone: '01819000003',
        fatherProfession: 'Engineer',
        motherName: 'Fatema Khatun',
        motherNameBn: 'ফাতেমা খাতুন',
        monthlyIncome: 80000,
      },
    ],
    groupInfo: {
      stream: 'BUSINESS_STUDIES',
      streamBn: 'ব্যবসায় শিক্ষা',
      compulsoryElectives: ['Accounting', 'Business Org & Mgmt', 'Finance & Banking'],
      fourthSubject: 'Economics',
    },
    attendanceSummary: {
      totalDays: 45,
      present: 42,
      absent: 2,
      late: 1,
      leave: 0,
      percentage: 93.3,
    },
  },

  // 2. College (HSC Science/Commerce/Humanities)
  {
    id: 'stu-college-001',
    tenantId: 'ten-college-002',
    studentIdCode: 'RIC-2026-0101',
    user: {
      fullName: 'Shadman Shakib',
      fullNameBn: 'শাদমান শাকিব',
      email: 'shadman.shakib@example.com',
      phone: '01713000001',
      avatarUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=300&q=80',
    },
    dateOfBirth: new Date('2008-02-14'),
    gender: 'MALE',
    bloodGroup: 'A_POSITIVE',
    birthRegNumber: '20081234567890991',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01713000002',
    presentAddress: 'Sector 3, Uttara, Dhaka',
    rfidCardNumber: 'RFID-RIC-2001',
    biometricId: 'BIO-2001',
    enrollments: [
      {
        id: 'enr-col-001',
        academicYearId: 'ay-2026',
        academicYearName: '2025-2026',
        branchId: 'b-col-01',
        branchName: 'Main Campus',
        shiftId: 's-col-01',
        shiftName: 'Day Shift',
        versionId: 'v-01',
        versionName: 'Bangla Version',
        classId: 'c-hsc-01',
        className: 'HSC 1st Year (XI)',
        classNameBn: 'একাদশ শ্রেণি',
        sectionId: 'sec-sci-a',
        sectionName: 'Science-A',
        rollNumber: 1,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Dr. Rafiqul Islam',
        fatherNameBn: 'ড. রফিকুল ইসলাম',
        fatherPhone: '01713000002',
        fatherProfession: 'Physician',
        motherName: 'Shamima Akter',
        motherNameBn: 'শামীমা আক্তার',
        monthlyIncome: 120000,
      },
    ],
    groupInfo: {
      stream: 'SCIENCE',
      streamBn: 'বিজ্ঞান বিভাগ',
      compulsoryElectives: ['Physics', 'Chemistry', 'Higher Mathematics'],
      fourthSubject: 'Biology (জীববিজ্ঞান - ৪র্থ বিষয়)',
      collegeAdmissionRoll: 'ADM-HSC-4012',
    },
    attendanceSummary: {
      totalDays: 42,
      present: 40,
      absent: 1,
      late: 1,
      leave: 0,
      percentage: 95.2,
    },
  },

  // 3. Qawmi Madrasa (Hifzul Quran & Kitab/Marhala)
  {
    id: 'stu-qawmi-001',
    tenantId: 'ten-qawmi-004',
    studentIdCode: 'JIDU-2026-0001',
    user: {
      fullName: 'Muhammad Abdullah Al-Mahmud',
      fullNameBn: 'মুহাম্মদ আব্দুল্লাহ আল-মাহমুদ',
      email: 'abdullah.mahmud@example.com',
      phone: '01911000001',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
    },
    dateOfBirth: new Date('2013-05-18'),
    gender: 'MALE',
    bloodGroup: 'AB_POSITIVE',
    birthRegNumber: '20131234567890456',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01911000002',
    presentAddress: 'Madrasa Boarding Hall, Room 302, Jatrabari, Dhaka',
    rfidCardNumber: 'RFID-JIDU-3001',
    biometricId: 'BIO-3001',
    enrollments: [
      {
        id: 'enr-qwm-001',
        academicYearId: 'ay-1447',
        academicYearName: '1447-1448 Hijri (2026)',
        branchId: 'b-qwm-01',
        branchName: 'Main Markaz',
        shiftId: 's-qwm-01',
        shiftName: 'Full-time Boarding (আবাসিক)',
        versionId: 'v-qwm-01',
        versionName: 'হিফজ বিভাগ (Hifz Stream)',
        classId: 'c-hifz',
        className: 'Hifzul Quran',
        classNameBn: 'হিফজুল কুরআন জামাত',
        sectionId: 'sec-hifz-a',
        sectionName: 'Halqa 1 (হলকা ১ - উস্তাদ ক্বারী আনোয়ার)',
        rollNumber: 1,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Moulana Habibur Rahman',
        fatherNameBn: 'মাওলানা হাবিবুর রহমান',
        fatherPhone: '01911000002',
        fatherProfession: 'Khatib & Islamic Scholar',
        motherName: 'Umme Kulsum',
        motherNameBn: 'উম্মে কুলসুম',
        monthlyIncome: 35000,
      },
    ],
    qawmiDetails: {
      marhala: 'HIFZUL_QURAN',
      marhalaBn: 'হিফজুল কুরআন বিভাগ',
      totalParasMemorized: 18,
      currentPara: 19,
      dailySabaqAveragePages: 1.5,
      boardRegistrationNo: 'BEFAQ-HIFZ-98214',
    },
    recentHifzLog: {
      date: new Date(),
      sabaqPara: 19,
      sabaqPageNumber: 382,
      sabaqLinesCount: 16,
      sabaqRating: 'MUMTAZ',
      sabqiPara: 18,
      sabqiPagesCount: 10,
      sabqiRating: 'JAYYID_JIDDAN',
      manzilParaNumber: 8,
      manzilQuarter: 'Full Para (পূর্ণ পারা)',
      manzilRating: 'JAYYID',
      remarks: 'আলহামদুলিল্লাহ মাদ্দে মুত্তাসিল ও ওয়াজিব গুন্নাহ চমৎকার হয়েছে।',
    },
    attendanceSummary: {
      totalDays: 50,
      present: 49,
      absent: 0,
      late: 1,
      leave: 0,
      percentage: 98.0,
    },
  },
  {
    id: 'stu-qawmi-002',
    tenantId: 'ten-qawmi-004',
    studentIdCode: 'JIDU-2026-0002',
    user: {
      fullName: 'Abdur Rahman Bin Tariq',
      fullNameBn: 'আব্দুর রহমান বিন তারিক',
      email: 'abdur.rahman@example.com',
      phone: '01911000003',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
    },
    dateOfBirth: new Date('2012-09-10'),
    gender: 'MALE',
    bloodGroup: 'O_POSITIVE',
    birthRegNumber: '20121234567890789',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01911000004',
    presentAddress: 'Madrasa Boarding Hall, Room 305, Jatrabari, Dhaka',
    rfidCardNumber: 'RFID-JIDU-3002',
    biometricId: 'BIO-3002',
    enrollments: [
      {
        id: 'enr-qwm-002',
        academicYearId: 'ay-1447',
        academicYearName: '1447-1448 Hijri (2026)',
        branchId: 'b-qwm-01',
        branchName: 'Main Markaz',
        shiftId: 's-qwm-01',
        shiftName: 'Full-time Boarding (আবাসিক)',
        versionId: 'v-qwm-01',
        versionName: 'হিফজ বিভাগ (Hifz Stream)',
        classId: 'c-hifz',
        className: 'Hifzul Quran',
        classNameBn: 'হিফজুল কুরআন জামাত',
        sectionId: 'sec-hifz-a',
        sectionName: 'Halqa 1 (হলকা ১ - উস্তাদ ক্বারী আনোয়ার)',
        rollNumber: 2,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Tariqul Islam',
        fatherNameBn: 'তারিকুল ইসলাম',
        fatherPhone: '01911000004',
        fatherProfession: 'Businessman',
        motherName: 'Ayesha Begum',
        motherNameBn: 'আয়েশা বেগম',
        monthlyIncome: 50000,
      },
    ],
    qawmiDetails: {
      marhala: 'HIFZUL_QURAN',
      marhalaBn: 'হিফজুল কুরআন বিভাগ',
      totalParasMemorized: 12,
      currentPara: 13,
      dailySabaqAveragePages: 1.0,
      boardRegistrationNo: 'BEFAQ-HIFZ-98215',
    },
    recentHifzLog: {
      date: new Date(),
      sabaqPara: 13,
      sabaqPageNumber: 260,
      sabaqLinesCount: 14,
      sabaqRating: 'JAYYID',
      sabqiPara: 12,
      sabqiPagesCount: 8,
      sabqiRating: 'JAYYID',
      manzilParaNumber: 4,
      manzilQuarter: 'Nisf (অর্ধেক পারা)',
      manzilRating: 'MAQBOOL',
      remarks: 'ইদগামে বাগুন্নাহ এর প্রতি আরও মনোযোগ দিতে হবে।',
    },
    attendanceSummary: {
      totalDays: 50,
      present: 48,
      absent: 1,
      late: 1,
      leave: 0,
      percentage: 96.0,
    },
  },

  // 4. Alia Madrasa (Dakhil & Alim Streams)
  {
    id: 'stu-alia-001',
    tenantId: 'ten-alia-003',
    studentIdCode: 'ALIA-2026-0001',
    user: {
      fullName: 'Naimul Islam',
      fullNameBn: 'হাফেজ ক্বারী নাঈমুল ইসলাম',
      email: 'naimul.islam@example.com',
      phone: '01815000001',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
    },
    dateOfBirth: new Date('2010-03-15'),
    gender: 'MALE',
    bloodGroup: 'B_POSITIVE',
    birthRegNumber: '20101234567890333',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01815000002',
    presentAddress: 'Madrasa Road, Bakshibazar, Dhaka',
    rfidCardNumber: 'RFID-ALIA-4001',
    biometricId: 'BIO-4001',
    enrollments: [
      {
        id: 'enr-alia-001',
        academicYearId: 'ay-2026',
        academicYearName: '2026',
        branchId: 'ba-01',
        branchName: 'Central Complex',
        shiftId: 'sa-01',
        shiftName: 'Morning/Day Shift',
        versionId: 'va-01',
        versionName: 'Madrasa Board Standard',
        classId: 'ca-03',
        className: 'Dakhil 10',
        classNameBn: 'দাখিল ১০ম শ্রেণি',
        sectionId: 'sec-alia-10a',
        sectionName: 'Al-Farooq',
        rollNumber: 1,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Moulana Sirajul Haque',
        fatherNameBn: 'মাওলানা সিরাজুল হক',
        fatherPhone: '01815000002',
        fatherProfession: 'Khatib',
        motherName: 'Razia Begum',
        motherNameBn: 'রাজিয়া বেগম',
        monthlyIncome: 45000,
      },
    ],
    groupInfo: {
      stream: 'GENERAL',
      streamBn: 'সাধারণ বিভাগ (দাখিল)',
      compulsoryElectives: ['Quran Majid', 'Hadith Sharif', 'Arabic 1st & 2nd', 'Fiqh'],
      fourthSubject: 'Agriculture Studies',
    },
    attendanceSummary: {
      totalDays: 45,
      present: 43,
      absent: 1,
      late: 1,
      leave: 0,
      percentage: 95.5,
    },
  },
  {
    id: 'stu-alia-002',
    tenantId: 'ten-alia-003',
    studentIdCode: 'ALIA-2026-0002',
    user: {
      fullName: 'Sadia Tasnim',
      fullNameBn: 'সাদিয়া তাসনিম',
      email: 'sadia.tasnim@example.com',
      phone: '01815000003',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    },
    dateOfBirth: new Date('2011-06-22'),
    gender: 'FEMALE',
    bloodGroup: 'A_POSITIVE',
    birthRegNumber: '20111234567890444',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01815000004',
    presentAddress: 'Chawkbazar, Lalbagh, Dhaka',
    rfidCardNumber: 'RFID-ALIA-4002',
    biometricId: 'BIO-4002',
    enrollments: [
      {
        id: 'enr-alia-002',
        academicYearId: 'ay-2026',
        academicYearName: '2026',
        branchId: 'ba-01',
        branchName: 'Central Complex',
        shiftId: 'sa-01',
        shiftName: 'Morning/Day Shift',
        versionId: 'va-01',
        versionName: 'Madrasa Board Standard',
        classId: 'ca-02',
        className: 'Dakhil 9',
        classNameBn: 'দাখিল ৯ম শ্রেণি',
        sectionId: 'sec-alia-9a',
        sectionName: 'Al-Khansa (Female Section)',
        rollNumber: 2,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Mahbubur Rahman',
        fatherNameBn: 'মাহবুবুর রহমান',
        fatherPhone: '01815000004',
        fatherProfession: 'Teacher',
        motherName: 'Salma Begum',
        motherNameBn: 'সালমা বেগম',
        monthlyIncome: 50000,
      },
    ],
    groupInfo: {
      stream: 'SCIENCE',
      streamBn: 'বিজ্ঞান বিভাগ (দাখিল)',
      compulsoryElectives: ['Physics', 'Chemistry', 'Higher Mathematics'],
      fourthSubject: 'Biology',
    },
    attendanceSummary: {
      totalDays: 45,
      present: 42,
      absent: 2,
      late: 1,
      leave: 0,
      percentage: 93.3,
    },
  },

  // Extra student for College (Female, Business Studies)
  {
    id: 'stu-college-002',
    tenantId: 'ten-college-002',
    studentIdCode: 'RIC-2026-0102',
    user: {
      fullName: 'Nusrat Sharmin',
      fullNameBn: 'নুসরাত শারমিন',
      email: 'nusrat.sharmin@example.com',
      phone: '01713000005',
      avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80',
    },
    dateOfBirth: new Date('2008-07-19'),
    gender: 'FEMALE',
    bloodGroup: 'B_POSITIVE',
    birthRegNumber: '20081234567890992',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01713000006',
    presentAddress: 'Sector 7, Uttara, Dhaka',
    rfidCardNumber: 'RFID-RIC-2002',
    biometricId: 'BIO-2002',
    enrollments: [
      {
        id: 'enr-col-002',
        academicYearId: 'ay-2026',
        academicYearName: '2025-2026',
        branchId: 'bc-01',
        branchName: 'Central Campus',
        shiftId: 'sc-01',
        shiftName: 'Day Shift',
        versionId: 'vc-01',
        versionName: 'Bangla Medium',
        classId: 'cc-01',
        className: 'HSC 1st Year (XI)',
        classNameBn: 'একাদশ শ্রেণি',
        sectionId: 'sec-bus-a',
        sectionName: 'Business-A',
        rollNumber: 2,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Sharif Ahmed',
        fatherNameBn: 'শরিফ আহমেদ',
        fatherPhone: '01713000006',
        fatherProfession: 'Banker',
        motherName: 'Hosne Ara',
        motherNameBn: 'হোসনে আরা',
        monthlyIncome: 95000,
      },
    ],
    groupInfo: {
      stream: 'BUSINESS_STUDIES',
      streamBn: 'ব্যবসায় শিক্ষা বিভাগ',
      compulsoryElectives: ['Accounting', 'Business Org & Mgmt', 'Finance & Banking'],
      fourthSubject: 'Economics',
    },
    attendanceSummary: {
      totalDays: 42,
      present: 39,
      absent: 2,
      late: 1,
      leave: 0,
      percentage: 92.8,
    },
  },

  // Extra student for School
  {
    id: 'stu-school-003',
    tenantId: 'ten-school-001',
    studentIdCode: 'RMSC-2026-0003',
    user: {
      fullName: 'Tanvir Ahmed',
      fullNameBn: 'তানভীর আহমেদ',
      email: 'tanvir.ahmed@example.com',
      phone: '01712000005',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
    },
    dateOfBirth: new Date('2014-11-05'),
    gender: 'MALE',
    bloodGroup: 'O_POSITIVE',
    birthRegNumber: '20141234567890555',
    nationality: 'Bangladeshi',
    religion: 'Islam',
    emergencyPhone: '01712000006',
    presentAddress: 'Kallyanpur, Dhaka',
    rfidCardNumber: 'RFID-RMSC-1003',
    biometricId: 'BIO-1003',
    enrollments: [
      {
        id: 'enr-003',
        academicYearId: 'ay-2026',
        academicYearName: '2026',
        branchId: 'b-01',
        branchName: 'Main Campus',
        shiftId: 's-01',
        shiftName: 'Morning Shift',
        versionId: 'v-01',
        versionName: 'Bangla Version',
        classId: 'c-01',
        className: 'Class 6',
        classNameBn: 'ষষ্ঠ শ্রেণি',
        sectionId: 'sec-01',
        sectionName: 'Padma (A)',
        rollNumber: 3,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Sirajul Islam',
        fatherNameBn: 'সিরাজুল ইসলাম',
        fatherPhone: '01712000006',
        fatherProfession: 'Trader',
        motherName: 'Khadija Begum',
        motherNameBn: 'খাদিজা বেগম',
        monthlyIncome: 60000,
      },
    ],
    groupInfo: {
      stream: 'GENERAL',
      streamBn: 'সাধারণ শ্রেণি',
      compulsoryElectives: ['Bangla', 'English', 'Math', 'Science'],
      fourthSubject: 'Agriculture',
    },
    attendanceSummary: {
      totalDays: 45,
      present: 44,
      absent: 0,
      late: 1,
      leave: 0,
      percentage: 97.7,
    },
  },
  // Class 8 Students for Fee Structure & Propagation Testing (Step 23)
  {
    id: 'stu-school-008',
    tenantId: 'ten-school-001',
    studentIdCode: 'RMSC-2026-0008',
    studentEmail: 'rafiqul.c8@school.rizexems.com',
    avatarUrl: null,
    user: {
      fullName: 'Rafiqul Islam',
      fullNameBn: 'রফিকুল ইসলাম',
      email: 'rafiqul.c8@school.rizexems.com',
      phone: '01712000008',
      avatarUrl: null,
      gender: 'MALE',
    },
    dateOfBirth: new Date('2013-05-10'),
    gender: 'MALE',
    bloodGroup: 'A_POSITIVE',
    enrollments: [
      {
        id: 'enr-c8-001',
        academicYearId: 'ay-2026',
        academicYearName: '2026',
        classId: 'c-03',
        className: 'Class 8',
        classNameBn: 'অষ্টম শ্রেণি',
        sectionId: 'sec-01',
        sectionName: 'Padma (A)',
        rollNumber: 1,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Kamal Hossain',
        fatherNameBn: 'কামাল হোসেন',
        fatherPhone: '01819000008',
      },
    ],
  },
  {
    id: 'stu-school-009',
    tenantId: 'ten-school-001',
    studentIdCode: 'RMSC-2026-0009',
    studentEmail: 'ayesha.c8@school.rizexems.com',
    avatarUrl: null,
    user: {
      fullName: 'Ayesha Siddiqua',
      fullNameBn: 'আয়েশা সিদ্দিকা',
      email: 'ayesha.c8@school.rizexems.com',
      phone: '01712000009',
      avatarUrl: null,
      gender: 'FEMALE',
    },
    dateOfBirth: new Date('2013-08-15'),
    gender: 'FEMALE',
    bloodGroup: 'O_POSITIVE',
    enrollments: [
      {
        id: 'enr-c8-002',
        academicYearId: 'ay-2026',
        academicYearName: '2026',
        classId: 'c-03',
        className: 'Class 8',
        classNameBn: 'অষ্টম শ্রেণি',
        sectionId: 'sec-01',
        sectionName: 'Padma (A)',
        rollNumber: 2,
        status: 'ACTIVE',
      },
    ],
    guardians: [
      {
        relationship: 'FATHER',
        fatherName: 'Abul Kashem',
        fatherNameBn: 'আবুল কাশেম',
        fatherPhone: '01819000009',
      },
    ],
  },
];

class StudentRepository extends BaseRepository {
  constructor() {
    super('studentProfile');
    this.memoryStudents = [...SEED_STUDENTS];
  }

  /**
   * Count active students enrolled in a tenant (used for capacity enforcement and quota progress)
   * @param {string} tenantId
   * @returns {Promise<number>}
   */
  async countActiveStudents(tenantId) {
    try {
      if (prisma && prisma.studentProfile) {
        return await prisma.studentProfile.count({
          where: {
            tenantId,
            status: { notIn: ['GRADUATED', 'TRANSFERRED', 'EXPELLED', 'INACTIVE'] },
          },
        });
      }
    } catch (e) {
      // In-memory fallback
    }

    return this.memoryStudents.filter(
      (s) => s.tenantId === tenantId && s.status !== 'INACTIVE' && s.status !== 'GRADUATED'
    ).length;
  }

  /**
   * Generates next student ID code in format: [TENANT_CODE]-[YEAR]-[ROLL]
   * @param {string} tenantCode e.g. "RMSC", "RIC", "JIDU"
   * @param {number|string} year e.g. 2026
   * @param {number} roll e.g. 1, 42
   * @returns {string} e.g. "RMSC-2026-0042"
   */
  generateStudentIdCode(tenantCode, year, roll) {
    const cleanCode = (tenantCode || 'EMS').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const cleanYear = year || new Date().getFullYear();
    const rollString = String(roll || 1).padStart(4, '0');
    return `${cleanCode}-${cleanYear}-${rollString}`;
  }

  /**
   * Finds next available roll number in a section for given academic year
   */
  async getNextRollNumber(tenantId, academicYearId, classId, sectionId) {
    try {
      if (prisma && prisma.$queryRaw) {
        const lastEnrollment = await prisma.studentEnrollment.findFirst({
          where: { tenantId, academicYearId, classId, sectionId },
          orderBy: { rollNumber: 'desc' },
        });
        return lastEnrollment ? lastEnrollment.rollNumber + 1 : 1;
      }
    } catch (e) {
      // Use in-memory fallback
    }

    const filtered = this.memoryStudents.filter(s => s.tenantId === tenantId);
    let maxRoll = 0;
    filtered.forEach(s => {
      s.enrollments.forEach(e => {
        if (e.classId === classId && e.sectionId === sectionId) {
          if (e.rollNumber > maxRoll) maxRoll = e.rollNumber;
        }
      });
    });
    return maxRoll + 1;
  }

  /**
   * Find student by ID (scoped by tenant)
   */
  async findByIdWithDetails(tenantId, studentId) {
    try {
      if (prisma && prisma.$queryRaw) {
        const student = await prisma.studentProfile.findFirst({
          where: { id: studentId, user: { tenantId } },
          include: {
            user: true,
            guardians: { include: { guardian: true } },
            enrollments: {
              include: { academicClass: true, section: true, branch: true, shift: true, academicYear: true },
              orderBy: { enrollmentDate: 'desc' },
            },
            collegeGroupMajors: true,
            hifzLogs: { orderBy: { date: 'desc' }, take: 10 },
          },
        });
        if (student) return student;
      }
    } catch (e) {
      // In-memory fallback
    }

    return this.memoryStudents.find(s => s.id === studentId && s.tenantId === tenantId) || null;
  }

  /**
   * Find student by RFID Card Tag, Biometric ID, or Student ID code (for Attendance device punch)
   */
  async findByDeviceCode(tenantId, deviceCode) {
    if (!deviceCode) return null;
    const clean = String(deviceCode).trim();

    try {
      if (prisma && prisma.$queryRaw) {
        const student = await prisma.studentProfile.findFirst({
          where: {
            OR: [
              { rfidCardNumber: clean },
              { biometricId: clean },
              { studentIdCode: clean },
            ],
            user: { tenantId },
          },
          include: {
            user: true,
            enrollments: {
              where: { status: 'ACTIVE' },
              include: { academicClass: true, section: true },
              take: 1,
            },
          },
        });
        if (student) return student;
      }
    } catch (e) {
      // Fallback
    }

    return this.memoryStudents.find(
      s => s.tenantId === tenantId && (s.rfidCardNumber === clean || s.biometricId === clean || s.studentIdCode === clean)
    ) || null;
  }

  /**
   * Find student by Student ID Code (e.g. "RMSC-2026-0001")
   */
  async findByStudentIdCode(tenantId, studentIdCode) {
    if (!studentIdCode) return null;
    const clean = String(studentIdCode).trim();
    const byDevice = await this.findByDeviceCode(tenantId, clean);
    if (byDevice) return byDevice;
    return this.memoryStudents.find(
      s => (s.tenantId === tenantId || !tenantId) && (s.studentIdCode === clean || s.id === clean)
    ) || null;
  }

  /**
   * Get paginated and filtered student list
   */
  async findStudents(tenantId, options = {}) {
    const { search, classId, sectionId, gender, status = 'ACTIVE', limit = 20, page = 1 } = options;

    try {
      if (prisma && prisma.$queryRaw) {
        const whereClause = {
          user: { tenantId },
          ...(gender ? { gender } : {}),
          ...(search
            ? {
                OR: [
                  { studentIdCode: { contains: search, mode: 'insensitive' } },
                  { user: { fullName: { contains: search, mode: 'insensitive' } } },
                  { user: { fullNameBn: { contains: search, mode: 'insensitive' } } },
                  { birthRegNumber: { contains: search } },
                ],
              }
            : {}),
        };

        const students = await prisma.studentProfile.findMany({
          where: whereClause,
          include: {
            user: true,
            enrollments: {
              include: { academicClass: true, section: true },
              orderBy: { enrollmentDate: 'desc' },
              take: 1,
            },
            guardians: { include: { guardian: true } },
          },
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { createdAt: 'desc' },
        });

        const total = await prisma.studentProfile.count({ where: whereClause });

        return {
          students,
          total,
          page,
          totalPages: Math.ceil(total / limit) || 1,
        };
      }
    } catch (e) {
      // Fallback
    }

    // In-Memory Filtering
    let list = this.memoryStudents.filter(s => s.tenantId === tenantId);

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        s =>
          s.studentIdCode.toLowerCase().includes(q) ||
          s.user.fullName.toLowerCase().includes(q) ||
          (s.user.fullNameBn && s.user.fullNameBn.includes(q)) ||
          (s.birthRegNumber && s.birthRegNumber.includes(q))
      );
    }

    if (classId) {
      list = list.filter(s => s.enrollments.some(e => e.classId === classId || e.className === classId || (classId.toLowerCase && e.className && e.className.toLowerCase().includes(classId.toLowerCase()))));
    }
    if (sectionId) {
      list = list.filter(s => s.enrollments.some(e => e.sectionId === sectionId));
    }
    if (gender) {
      list = list.filter(s => s.gender === gender);
    }

    const total = list.length;
    const startIndex = (page - 1) * limit;
    const paginated = list.slice(startIndex, startIndex + limit);

    return {
      students: paginated,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Creates a student record with user, student profile, guardian, and enrollment
   */
  async createAdmission(tenantId, data) {
    const studentId = `stu-${Date.now()}`;
    const studentCode = data.studentIdCode || ('STU-' + Date.now().toString().slice(-6));
    const newStudent = {
      id: studentId,
      tenantId,
      studentIdCode: studentCode,
      user: {
        fullName: data.fullName,
        fullNameBn: data.fullNameBn || data.fullName,
        email: data.student_email || data.studentEmail || data.email || `${studentCode.toLowerCase()}@student.ems`,
        phone: data.phone || data.emergencyPhone,
        avatarUrl: data.avatarUrl || data.photoUrl || data.photo_url || null,
        gender: data.gender || 'MALE',
      },
      studentEmail: data.student_email || data.studentEmail || data.email || null,
      guardianEmail: data.guardian_email || data.guardianEmail || null,
      avatarUrl: data.avatarUrl || data.photoUrl || data.photo_url || null,
      dateOfBirth: new Date(data.dateOfBirth || '2012-01-01'),
      gender: data.gender || 'MALE',
      bloodGroup: data.bloodGroup || 'A_POSITIVE',
      birthRegNumber: data.birthRegNumber,
      nationality: data.nationality || 'Bangladeshi',
      religion: data.religion || 'Islam',
      emergencyPhone: data.emergencyPhone,
      presentAddress: data.presentAddress || 'Dhaka, Bangladesh',
      permanentAddress: data.permanentAddress || data.presentAddress,
      rfidCardNumber: data.rfidCardNumber || `RFID-${data.studentIdCode}`,
      biometricId: data.biometricId || `BIO-${Date.now().toString().slice(-4)}`,
      previousSchool: data.previousSchool,
      enrollments: [
        {
          id: `enr-${Date.now()}`,
          academicYearId: data.academicYearId || 'ay-2026',
          academicYearName: data.academicYearName || '2026',
          branchId: data.branchId || 'b-01',
          branchName: data.branchName || 'Main Campus',
          shiftId: data.shiftId || 's-01',
          shiftName: data.shiftName || 'Morning Shift',
          versionId: data.versionId || 'v-01',
          versionName: data.versionName || 'Bangla Version',
          classId: data.classId,
          className: data.className || 'Class',
          classNameBn: data.classNameBn,
          sectionId: data.sectionId,
          sectionName: data.sectionName || 'Section A',
          rollNumber: parseInt(data.rollNumber, 10) || 1,
          status: 'ACTIVE',
        },
      ],
      guardians: [
        {
          relationship: data.guardianRelationship || 'FATHER',
          fatherName: data.fatherName,
          fatherNameBn: data.fatherNameBn,
          fatherPhone: data.fatherPhone,
          fatherProfession: data.fatherProfession,
          guardianEmail: data.guardian_email || data.guardianEmail || null,
          motherName: data.motherName,
          motherNameBn: data.motherNameBn,
          motherPhone: data.motherPhone,
          motherProfession: data.motherProfession,
          monthlyIncome: data.monthlyIncome ? Number(data.monthlyIncome) : 0,
        },
      ],
      groupInfo: data.groupInfo || null,
      qawmiDetails: data.qawmiDetails || null,
      attendanceSummary: {
        totalDays: 0,
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
        percentage: 100.0,
      },
      createdAt: new Date(),
    };

    // Store in memory
    this.memoryStudents.unshift(newStudent);
    logger.info(`Student admission created: ${newStudent.studentIdCode} (${newStudent.user.fullName}) for tenant ${tenantId}`);

    return newStudent;
  }

  /**
   * Updates an existing student record and custom photo
   */
  async updateStudent(tenantId, studentId, data) {
    try {
      if (prisma && prisma.$queryRaw) {
        // Prisma database update
        const updated = await prisma.studentProfile.update({
          where: { id: studentId },
          data: {
            dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
            gender: data.gender,
            bloodGroup: data.bloodGroup,
            birthRegNumber: data.birthRegNumber,
            religion: data.religion,
            emergencyPhone: data.emergencyPhone,
            presentAddress: data.presentAddress,
            permanentAddress: data.permanentAddress,
            rfidCardNumber: data.rfidCardNumber,
            biometricId: data.biometricId,
            user: {
              update: {
                fullName: data.fullName,
                fullNameBn: data.fullNameBn,
                email: data.email,
                phone: data.phone || data.emergencyPhone,
                avatarUrl: data.avatarUrl,
              },
            },
          },
          include: {
            user: true,
            enrollments: true,
            guardians: true,
          },
        });
        if (updated) return updated;
      }
    } catch (e) {
      logger.debug(`Prisma updateStudent fallback to memory: ${e.message}`);
    }

    // In-Memory Fallback Update
    const student = this.memoryStudents.find(
      (s) => s.id === studentId && (s.tenantId === tenantId || !tenantId)
    );

    if (!student) {
      const error = new Error('Student not found for update');
      error.status = 404;
      throw error;
    }

    // 1. Update Core User Info & Avatar
    if (data.fullName) student.user.fullName = data.fullName;
    if (data.fullNameBn) student.user.fullNameBn = data.fullNameBn;
    if (data.student_email !== undefined || data.studentEmail !== undefined || data.email !== undefined) {
      const semail = data.student_email || data.studentEmail || data.email || null;
      student.studentEmail = semail;
      student.user.email = semail;
    }
    if (data.guardian_email !== undefined || data.guardianEmail !== undefined) {
      const gemail = data.guardian_email || data.guardianEmail || null;
      student.guardianEmail = gemail;
      if (student.guardians && student.guardians[0]) {
        student.guardians[0].guardianEmail = gemail;
      }
    }
    if (data.phone) student.user.phone = data.phone;
    if (data.avatarUrl !== undefined || data.photoUrl !== undefined || data.photo_url !== undefined) {
      const pUrl = data.avatarUrl || data.photoUrl || data.photo_url || null;
      student.user.avatarUrl = pUrl;
      student.avatarUrl = pUrl;
    }

    // 2. Update Student Profile Fields
    if (data.dateOfBirth) student.dateOfBirth = new Date(data.dateOfBirth);
    if (data.gender) student.gender = data.gender;
    if (data.bloodGroup) student.bloodGroup = data.bloodGroup;
    if (data.birthRegNumber !== undefined) student.birthRegNumber = data.birthRegNumber;
    if (data.nationality) student.nationality = data.nationality;
    if (data.religion) student.religion = data.religion;
    if (data.emergencyPhone) student.emergencyPhone = data.emergencyPhone;
    if (data.presentAddress) student.presentAddress = data.presentAddress;
    if (data.permanentAddress) student.permanentAddress = data.permanentAddress;
    if (data.rfidCardNumber !== undefined) student.rfidCardNumber = data.rfidCardNumber;
    if (data.biometricId !== undefined) student.biometricId = data.biometricId;
    if (data.previousSchool !== undefined) student.previousSchool = data.previousSchool;

    // 3. Update Enrollment (Class, Section, Roll)
    if (student.enrollments && student.enrollments.length > 0) {
      const enr = student.enrollments[0];
      if (data.classId) enr.classId = data.classId;
      if (data.className) enr.className = data.className;
      if (data.classNameBn) enr.classNameBn = data.classNameBn;
      if (data.sectionId) enr.sectionId = data.sectionId;
      if (data.sectionName) enr.sectionName = data.sectionName;
      if (data.rollNumber !== undefined) enr.rollNumber = parseInt(data.rollNumber, 10) || enr.rollNumber;
      if (data.stream) enr.stream = data.stream;
    }

    // 4. Update Guardian Details
    if (student.guardians && student.guardians.length > 0) {
      const g = student.guardians[0];
      if (data.fatherName) g.fatherName = data.fatherName;
      if (data.fatherNameBn) g.fatherNameBn = data.fatherNameBn;
      if (data.fatherPhone) g.fatherPhone = data.fatherPhone;
      if (data.fatherProfession) g.fatherProfession = data.fatherProfession;
      if (data.guardian_email !== undefined || data.guardianEmail !== undefined) {
        g.guardianEmail = data.guardian_email || data.guardianEmail || null;
      }
      if (data.motherName) g.motherName = data.motherName;
      if (data.motherNameBn) g.motherNameBn = data.motherNameBn;
      if (data.motherPhone) g.motherPhone = data.motherPhone;
      if (data.motherProfession) g.motherProfession = data.motherProfession;
      if (data.monthlyIncome !== undefined) g.monthlyIncome = Number(data.monthlyIncome) || g.monthlyIncome;
    }

    // 5. Update Institution-specific group info or qawmi details
    if (data.groupInfo) student.groupInfo = { ...student.groupInfo, ...data.groupInfo };
    if (data.qawmiDetails) student.qawmiDetails = { ...student.qawmiDetails, ...data.qawmiDetails };

    student.updatedAt = new Date();

    // Synchronize avatar & name to UserRepository session store if matched
    try {
      const _userRepository_mod = require('./user.repository');

      const userRepository = _userRepository_mod?.default || _userRepository_mod;
      userRepository.updateUserAvatar(student.studentIdCode, student.user.avatarUrl, student.user.fullName, student.user.fullNameBn);
    } catch (syncErr) {
      // Ignored
    }

    logger.info(`Student updated successfully: ${student.studentIdCode} (${student.user.fullName})`);

    return student;
  }
}

export default new StudentRepository();
