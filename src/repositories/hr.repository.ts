/**
 * HR & Staff Repository
 * Manages Teaching & Non-Teaching Staff, On-Demand Software Access Provisioning,
 * Daily Attendance, Leave Balances & Approval, and Document Credentials.
 */

import BaseRepository from './base.repository';
const _userRepository_mod = require('./user.repository');

const userRepository = _userRepository_mod?.default || _userRepository_mod;
const _permissionRepository_mod = require('./permission.repository');

const permissionRepository = _permissionRepository_mod?.default || _permissionRepository_mod;
const bcrypt = require('bcryptjs');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Realistic seed staff catalog across institution types
const SEED_STAFF_MEMBERS = [
  // 1. School (RMSC)
  {
    id: 'stf-sch-001',
    tenantId: 'ten-school-001',
    employeeId: 'RMSC-TCH-001',
    category: 'TEACHING',
    fullName: 'Kamrul Hasan',
    fullNameBn: 'মুহাম্মদ কামরুল হাসান',
    designation: 'Senior Mathematics Teacher',
    designationBn: 'সিনিয়র গণিত শিক্ষক',
    department: 'Science & Mathematics',
    gender: 'MALE',
    phone: '01712000001',
    email: 'kamrul.hasan@rizexschool.edu.bd',
    nidNumber: '19882691234567890',
    bloodGroup: 'B_POSITIVE',
    presentAddress: 'House 14, Road 5, Dhanmondi, Dhaka',
    permanentAddress: 'Village: Choto Mirzapur, Feni Sadar, Feni',
    joiningDate: new Date('2022-01-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-EMP-101',
    verifyToken: 'VRF-RMSC-TCH-001-9871',
    basicSalary: 32000,
    houseRent: 12000,
    medicalAllowance: 2500,
    transportAllowance: 3500,
    specialAllowance: 0,
    bankName: 'Islami Bank Bangladesh PLC',
    bankAccountNo: '20501190200142',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01712000001',
    hasSystemAccess: true,
    userId: 'usr-tch-001',
    customPermissions: null,
    createdAt: new Date('2022-01-01'),
  },
  {
    id: 'stf-sch-002',
    tenantId: 'ten-school-001',
    employeeId: 'RMSC-TCH-002',
    category: 'TEACHING',
    fullName: 'Farhana Chowdhury',
    fullNameBn: 'ফারহানা চৌধুরী',
    designation: 'Assistant English Teacher',
    designationBn: 'সহকারী ইংরেজি শিক্ষক',
    department: 'English & Humanities',
    gender: 'FEMALE',
    phone: '01819000002',
    email: 'farhana.chowdhury@rizexschool.edu.bd',
    nidNumber: '19912691234567891',
    bloodGroup: 'A_POSITIVE',
    presentAddress: 'Sector 4, Uttara, Dhaka',
    permanentAddress: 'Laksham Road, Cumilla',
    joiningDate: new Date('2023-03-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-EMP-102',
    verifyToken: 'VRF-RMSC-TCH-002-8712',
    basicSalary: 28000,
    houseRent: 10000,
    medicalAllowance: 2000,
    transportAllowance: 2500,
    specialAllowance: 0,
    bankName: 'Dutch Bangla Bank PLC',
    bankAccountNo: '115101004821',
    mobileBankingType: 'Nagad',
    mobileBankingNo: '01819000002',
    hasSystemAccess: true,
    userId: 'usr-tch-002',
    customPermissions: null,
    createdAt: new Date('2023-03-01'),
  },
  {
    id: 'stf-sch-003',
    tenantId: 'ten-school-001',
    employeeId: 'RMSC-TCH-003',
    category: 'TEACHING',
    fullName: 'Tariqul Anam',
    fullNameBn: 'তারিকুল আনাম',
    designation: 'Assistant Science Teacher (Offline/Part-time)',
    designationBn: 'সহকারী বিজ্ঞান শিক্ষক (অফলাইন/পার্ট-টাইম)',
    department: 'General Science',
    gender: 'MALE',
    phone: '01713000033',
    email: 'tariqul.anam@gmail.com',
    nidNumber: '19932691234567892',
    bloodGroup: 'O_POSITIVE',
    presentAddress: 'Mirpur 10, Dhaka',
    permanentAddress: 'Pabna Sadar, Pabna',
    joiningDate: new Date('2024-01-15'),
    employmentType: 'PART_TIME',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-EMP-103',
    verifyToken: 'VRF-RMSC-TCH-003-6521',
    basicSalary: 20000,
    houseRent: 5000,
    medicalAllowance: 1500,
    transportAllowance: 1500,
    specialAllowance: 0,
    bankName: 'Sonali Bank PLC',
    bankAccountNo: '34012900124',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01713000033',
    hasSystemAccess: false, // HR Profile Only by default!
    userId: null,
    customPermissions: null,
    createdAt: new Date('2024-01-15'),
  },
  {
    id: 'stf-sch-004',
    tenantId: 'ten-school-001',
    employeeId: 'RMSC-STF-001',
    category: 'NON_TEACHING',
    fullName: 'Abdul Jalil',
    fullNameBn: 'আব্দুল জলিল',
    designation: 'Senior Security Guard & Gatekeeper',
    designationBn: 'প্রধান নিরাপত্তা প্রহরী ও গেটকিপার',
    department: 'Security & Campus Safety',
    gender: 'MALE',
    phone: '01714000044',
    email: null,
    nidNumber: '19752691234567893',
    bloodGroup: 'AB_POSITIVE',
    presentAddress: 'Campus Staff Quarters, Dhaka',
    permanentAddress: 'Brahmanbaria Sadar',
    joiningDate: new Date('2021-06-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-EMP-201',
    verifyToken: 'VRF-RMSC-STF-001-3211',
    basicSalary: 15000,
    houseRent: 3000,
    medicalAllowance: 1000,
    transportAllowance: 1000,
    specialAllowance: 500,
    bankName: 'Cash',
    bankAccountNo: null,
    mobileBankingType: 'bKash',
    mobileBankingNo: '01714000044',
    hasSystemAccess: false, // HR Profile Only!
    userId: null,
    customPermissions: null,
    createdAt: new Date('2021-06-01'),
  },
  {
    id: 'stf-sch-005',
    tenantId: 'ten-school-001',
    employeeId: 'RMSC-STF-002',
    category: 'NON_TEACHING',
    fullName: 'Rahima Begum',
    fullNameBn: 'রহিমা বেগম',
    designation: 'Office Assistant & Caretaker (Aya)',
    designationBn: 'অফিস সহায়ক ও আয়া',
    department: 'Administration Support',
    gender: 'FEMALE',
    phone: '01715000055',
    email: null,
    nidNumber: '19822691234567894',
    bloodGroup: 'A_POSITIVE',
    presentAddress: 'Tejgaon, Dhaka',
    permanentAddress: 'Tangail Sadar',
    joiningDate: new Date('2022-04-10'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-EMP-202',
    verifyToken: 'VRF-RMSC-STF-002-1244',
    basicSalary: 14000,
    houseRent: 3000,
    medicalAllowance: 1000,
    transportAllowance: 1000,
    specialAllowance: 0,
    bankName: 'Cash',
    bankAccountNo: null,
    mobileBankingType: 'Nagad',
    mobileBankingNo: '01715000055',
    hasSystemAccess: false, // HR Profile Only!
    userId: null,
    customPermissions: null,
    createdAt: new Date('2022-04-10'),
  },

  // 2. College (DCMC / RIC)
  {
    id: 'stf-col-001',
    tenantId: 'ten-college-002',
    employeeId: 'RIC-TCH-001',
    category: 'TEACHING',
    fullName: 'Prof. Shamsul Huda',
    fullNameBn: 'প্রফেসর শামসুল হুদা',
    designation: 'Principal & Head of Department',
    designationBn: 'অধ্যক্ষ ও বিভাগীয় প্রধান',
    department: 'Higher Secondary Administration',
    gender: 'MALE',
    phone: '01712000020',
    email: 'admin@college.rizexems.com',
    nidNumber: '19702691234567895',
    bloodGroup: 'B_POSITIVE',
    presentAddress: 'Dhanmondi, Dhaka',
    permanentAddress: 'Narsingdi Sadar',
    joiningDate: new Date('2020-01-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-COL-101',
    verifyToken: 'VRF-RIC-TCH-001-4451',
    basicSalary: 45000,
    houseRent: 18000,
    medicalAllowance: 3000,
    transportAllowance: 4000,
    specialAllowance: 5000,
    bankName: 'Sonali Bank PLC',
    bankAccountNo: '1029384756',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01712000020',
    hasSystemAccess: true,
    userId: 'usr-admin-college-02',
    customPermissions: null,
    createdAt: new Date('2020-01-01'),
  },
  {
    id: 'stf-col-002',
    tenantId: 'ten-college-002',
    employeeId: 'RIC-TCH-002',
    category: 'TEACHING',
    fullName: 'Dr. Mahbubur Rahman',
    fullNameBn: 'ড. মাহবুবুর রহমান',
    designation: 'Lecturer in Physics',
    designationBn: 'প্রভাষক (পদার্থবিজ্ঞান)',
    department: 'Science (HSC)',
    gender: 'MALE',
    phone: '01716000066',
    email: 'mahbub.physics@rizexcollege.edu.bd',
    nidNumber: '19892691234567896',
    bloodGroup: 'O_POSITIVE',
    presentAddress: 'Uttara, Dhaka',
    permanentAddress: 'Rajshahi Sadar',
    joiningDate: new Date('2023-07-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-COL-102',
    verifyToken: 'VRF-RIC-TCH-002-8821',
    basicSalary: 30000,
    houseRent: 10000,
    medicalAllowance: 2000,
    transportAllowance: 2000,
    specialAllowance: 0,
    bankName: 'Dutch Bangla Bank PLC',
    bankAccountNo: '115101009988',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01716000066',
    hasSystemAccess: false, // HR Profile Only!
    userId: null,
    customPermissions: null,
    createdAt: new Date('2023-07-01'),
  },
  {
    id: 'stf-col-003',
    tenantId: 'ten-college-002',
    employeeId: 'RIC-STF-001',
    category: 'NON_TEACHING',
    fullName: 'Rafiqul Islam',
    fullNameBn: 'রফিকুল ইসলাম',
    designation: 'Lab Assistant & IT Maintenance',
    designationBn: 'ল্যাব সহকারী ও আইটি টেকনিশিয়ান',
    department: 'Computer & Science Lab',
    gender: 'MALE',
    phone: '01717000077',
    email: 'rafiqul.lab@gmail.com',
    nidNumber: '19942691234567897',
    bloodGroup: 'A_POSITIVE',
    presentAddress: 'Mirpur, Dhaka',
    permanentAddress: 'Kishoreganj',
    joiningDate: new Date('2022-11-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-COL-201',
    verifyToken: 'VRF-RIC-STF-001-3312',
    basicSalary: 18000,
    houseRent: 4000,
    medicalAllowance: 1500,
    transportAllowance: 1500,
    specialAllowance: 0,
    bankName: 'BRAC Bank PLC',
    bankAccountNo: '15012099381',
    mobileBankingType: 'Nagad',
    mobileBankingNo: '01717000077',
    hasSystemAccess: false, // HR Profile Only!
    userId: null,
    customPermissions: null,
    createdAt: new Date('2022-11-01'),
  },

  // 3. Qawmi Madrasa (JIDU)
  {
    id: 'stf-qaw-001',
    tenantId: 'ten-qawmi-004',
    employeeId: 'JIDU-TCH-001',
    category: 'TEACHING',
    fullName: 'Mawlana Qari Enamul Hasan',
    fullNameBn: 'মাওলানা ক্বারী এনামুল হাসান',
    designation: 'Head of Hifz Division (উস্তাদুল হুফফাজ)',
    designationBn: 'প্রধান হিফজ শিক্ষক ও মুহাদ্দিস',
    department: 'Hifz & Qiraat',
    gender: 'MALE',
    phone: '01712000041',
    email: 'enamul.hifz@darululoom.edu.bd',
    nidNumber: '19842691234567898',
    bloodGroup: 'B_POSITIVE',
    presentAddress: 'Madrasa Quarter, Signboard, Narayanganj',
    permanentAddress: 'Hathazari, Chattogram',
    joiningDate: new Date('2020-03-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-QAW-101',
    verifyToken: 'VRF-JIDU-TCH-001-1199',
    basicSalary: 22000,
    houseRent: 6000,
    medicalAllowance: 1500,
    transportAllowance: 1000,
    specialAllowance: 2000,
    bankName: 'Islami Bank Bangladesh PLC',
    bankAccountNo: '205011999988',
    mobileBankingType: 'bKash',
    mobileBankingNo: '01712000041',
    hasSystemAccess: true,
    userId: 'usr-ustad-001',
    customPermissions: null,
    createdAt: new Date('2020-03-01'),
  },
  {
    id: 'stf-qaw-002',
    tenantId: 'ten-qawmi-004',
    employeeId: 'JIDU-TCH-002',
    category: 'TEACHING',
    fullName: 'Hafiz Nurul Huda',
    fullNameBn: 'হাফেজ নুরুল হুদা',
    designation: 'Assistant Hifz Ustad',
    designationBn: 'সহকারী হিফজ উস্তাদ',
    department: 'Hifz Sabaq Section',
    gender: 'MALE',
    phone: '01718000088',
    email: null,
    nidNumber: '19962691234567899',
    bloodGroup: 'O_POSITIVE',
    presentAddress: 'Madrasa Compound, Narayanganj',
    permanentAddress: 'Cox\'s Bazar Sadar',
    joiningDate: new Date('2023-01-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-QAW-102',
    verifyToken: 'VRF-JIDU-TCH-002-7711',
    basicSalary: 16000,
    houseRent: 4000,
    medicalAllowance: 1000,
    transportAllowance: 1000,
    specialAllowance: 0,
    bankName: 'Cash',
    bankAccountNo: null,
    mobileBankingType: 'bKash',
    mobileBankingNo: '01718000088',
    hasSystemAccess: false, // Offline Ustad!
    userId: null,
    customPermissions: null,
    createdAt: new Date('2023-01-01'),
  },
  {
    id: 'stf-qaw-003',
    tenantId: 'ten-qawmi-004',
    employeeId: 'JIDU-STF-001',
    category: 'NON_TEACHING',
    fullName: 'Abdul Karim',
    fullNameBn: 'আব্দুল করিম',
    designation: 'Head Cook & Mess In-charge',
    designationBn: 'প্রধান বাবুর্চি ও মেস ইনচার্জ',
    department: 'Madrasa Kitchen & Mess',
    gender: 'MALE',
    phone: '01719000099',
    email: null,
    nidNumber: '19792691234567800',
    bloodGroup: 'A_POSITIVE',
    presentAddress: 'Kitchen Staff Quarter, Narayanganj',
    permanentAddress: 'Barishal Sadar',
    joiningDate: new Date('2019-05-01'),
    employmentType: 'PERMANENT',
    status: 'ACTIVE',
    photoUrl: null,
    deviceCode: 'DEV-QAW-201',
    verifyToken: 'VRF-JIDU-STF-001-9922',
    basicSalary: 15000,
    houseRent: 3000,
    medicalAllowance: 1000,
    transportAllowance: 1000,
    specialAllowance: 1000,
    bankName: 'Cash',
    bankAccountNo: null,
    mobileBankingType: 'bKash',
    mobileBankingNo: '01719000099',
    hasSystemAccess: false, // Offline Cook!
    userId: null,
    customPermissions: null,
    createdAt: new Date('2019-05-01'),
  },
];

// Seed staff leave records
const SEED_STAFF_LEAVES = [
  {
    id: 'lv-001',
    tenantId: 'ten-school-001',
    staffId: 'stf-sch-002',
    leaveType: 'CASUAL',
    startDate: new Date('2026-02-10'),
    endDate: new Date('2026-02-11'),
    totalDays: 2,
    reason: 'পারিবারিক জরুরি কাজ',
    status: 'APPROVED',
    appliedAt: new Date('2026-02-08'),
    approvedBy: 'School Principal',
    approvedAt: new Date('2026-02-09'),
    adminRemarks: 'অনুমোদিত',
  },
  {
    id: 'lv-002',
    tenantId: 'ten-school-001',
    staffId: 'stf-sch-003',
    leaveType: 'SICK',
    startDate: new Date('2026-02-15'),
    endDate: new Date('2026-02-16'),
    totalDays: 2,
    reason: 'জ্বর ও শারীরিক অসুস্থতা',
    status: 'APPROVED',
    appliedAt: new Date('2026-02-14'),
    approvedBy: 'School Principal',
    approvedAt: new Date('2026-02-14'),
    adminRemarks: 'চিকিৎসা ব্যবস্থাপত্র অনুযায়ী মঞ্জুর',
  },
  {
    id: 'lv-003',
    tenantId: 'ten-school-001',
    staffId: 'stf-sch-004',
    leaveType: 'CASUAL',
    startDate: new Date('2026-03-01'),
    endDate: new Date('2026-03-03'),
    totalDays: 3,
    reason: 'গ্রামের বাড়িতে যাওয়া',
    status: 'PENDING',
    appliedAt: new Date('2026-02-25'),
    approvedBy: null,
    approvedAt: null,
    adminRemarks: null,
  },
];

// Seed staff attendance logs
const SEED_STAFF_ATTENDANCE = [
  {
    id: 'att-stf-001',
    tenantId: 'ten-school-001',
    staffId: 'stf-sch-001',
    date: '2026-02-28',
    status: 'PRESENT',
    checkInTime: new Date('2026-02-28T08:15:00Z'),
    checkOutTime: new Date('2026-02-28T14:30:00Z'),
    method: 'BIOMETRIC_FINGERPRINT',
    deviceSn: 'DEV-EMP-101',
    remarks: 'সময়মত উপস্থিতি',
  },
  {
    id: 'att-stf-002',
    tenantId: 'ten-school-001',
    staffId: 'stf-sch-002',
    date: '2026-02-28',
    status: 'PRESENT',
    checkInTime: new Date('2026-02-28T08:25:00Z'),
    checkOutTime: new Date('2026-02-28T14:30:00Z'),
    method: 'RFID_CARD',
    deviceSn: 'DEV-EMP-102',
    remarks: 'সময়মত উপস্থিতি',
  },
  {
    id: 'att-stf-003',
    tenantId: 'ten-school-001',
    staffId: 'stf-sch-003',
    date: '2026-02-28',
    status: 'LATE',
    checkInTime: new Date('2026-02-28T09:10:00Z'),
    checkOutTime: new Date('2026-02-28T14:30:00Z'),
    method: 'MANUAL',
    deviceSn: null,
    remarks: 'যানজটের কারণে ২৫ মিনিট বিলম্ব',
  },
  {
    id: 'att-stf-004',
    tenantId: 'ten-school-001',
    staffId: 'stf-sch-004',
    date: '2026-02-28',
    status: 'PRESENT',
    checkInTime: new Date('2026-02-28T07:45:00Z'),
    checkOutTime: new Date('2026-02-28T18:00:00Z'),
    method: 'BIOMETRIC_FINGERPRINT',
    deviceSn: 'DEV-EMP-201',
    remarks: 'মর্নিং শিফট সিকিউরিটি ডিউটি',
  },
  {
    id: 'att-stf-005',
    tenantId: 'ten-school-001',
    staffId: 'stf-sch-005',
    date: '2026-02-28',
    status: 'PRESENT',
    checkInTime: new Date('2026-02-28T08:00:00Z'),
    checkOutTime: new Date('2026-02-28T15:00:00Z'),
    method: 'MANUAL',
    deviceSn: null,
    remarks: 'অফিস সাপোর্ট ডিউটি',
  },
];

class HrRepository extends BaseRepository {
  constructor() {
    super('staffMember');
    this.memoryStaff = [...SEED_STAFF_MEMBERS];
    this.memoryLeaves = [...SEED_STAFF_LEAVES];
    this.memoryAttendance = [...SEED_STAFF_ATTENDANCE];
  }

  /**
   * List staff members with category, status, and software access filters
   */
  async listStaff(tenantId, filters = {}) {
    let list = this.memoryStaff.filter(s => s.tenantId === tenantId);

    // 1. Category Filter: ALL, TEACHING, NON_TEACHING
    if (filters.category && filters.category !== 'ALL') {
      list = list.filter(s => s.category === filters.category);
    }

    // 2. Status Filter: ALL, ACTIVE, RESIGNED, ON_LEAVE
    if (filters.status && filters.status !== 'ALL') {
      list = list.filter(s => s.status === filters.status);
    }

    // 3. Access Status Filter: ALL, WITH_ACCESS, HR_ONLY
    if (filters.accessStatus && filters.accessStatus !== 'ALL') {
      if (filters.accessStatus === 'WITH_ACCESS') {
        list = list.filter(s => s.hasSystemAccess === true);
      } else if (filters.accessStatus === 'HR_ONLY') {
        list = list.filter(s => s.hasSystemAccess === false);
      }
    }

    // 4. Text Search
    const search = String(filters.search || filters.q || '').trim().toLowerCase();
    if (search) {
      list = list.filter(s =>
        (s.fullName && s.fullName.toLowerCase().includes(search)) ||
        (s.fullNameBn && s.fullNameBn.toLowerCase().includes(search)) ||
        (s.employeeId && s.employeeId.toLowerCase().includes(search)) ||
        (s.designation && s.designation.toLowerCase().includes(search)) ||
        (s.department && s.department.toLowerCase().includes(search)) ||
        (s.phone && s.phone.includes(search)) ||
        (s.email && s.email.toLowerCase().includes(search))
      );
    }

    // Enrich with linked user info if system access is active or previously linked
    const allMemUsers = userRepository.getAllUsers ? userRepository.getAllUsers() : [];
    let enriched = list.map(s => {
      const linkedUser = s.userId ? (allMemUsers.find(u => u.id === s.userId) || null) : null;
      const effectiveRole = s.role || linkedUser?.role || null;
      return {
        ...s,
        role: effectiveRole,
        isPrimaryAdmin: Boolean(s.isPrimaryAdmin || effectiveRole === 'INSTITUTE_ADMIN'),
        customPermissions: s.customPermissions || linkedUser?.customPermissions || null,
        linkedUser: linkedUser ? {
          id: linkedUser.id,
          username: linkedUser.username,
          email: linkedUser.email,
          phone: linkedUser.phone,
          role: linkedUser.role,
          status: linkedUser.status,
        } : null,
      };
    });

    // 5. Role / RoleGroup / Tab Filter
    if (filters.role && filters.role !== 'ALL') {
      enriched = enriched.filter(s => s.role === filters.role);
    }
    const roleGroup = filters.roleGroup || filters.tab;
    if (roleGroup && roleGroup !== 'ALL') {
      if (roleGroup === 'ADMINS') {
        enriched = enriched.filter(s => ['INSTITUTE_ADMIN', 'CO_ADMIN'].includes(s.role));
      } else if (roleGroup === 'TEACHING' || roleGroup === 'TEACHERS') {
        enriched = enriched.filter(s => s.category === 'TEACHING');
      } else if (roleGroup === 'SUPPORT') {
        enriched = enriched.filter(s => s.category === 'NON_TEACHING' && !['INSTITUTE_ADMIN', 'CO_ADMIN'].includes(s.role));
      } else if (roleGroup === 'WITH_ACCESS') {
        enriched = enriched.filter(s => s.hasSystemAccess === true);
      } else if (roleGroup === 'HR_ONLY') {
        enriched = enriched.filter(s => s.hasSystemAccess === false);
      }
    }

    return enriched.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  /**
   * Find staff member by linked User ID (used by Auth Guard & Revocation Check)
   */
  async findByUserId(userId) {
    if (!userId) return null;
    const mem = this.memoryStaff.find(s => s.userId === userId);
    if (mem) return mem;
    return null;
  }

  /**
   * Find staff member by ID
   */
  async findById(tenantId, id) {
    const staff = this.memoryStaff.find(s => s.tenantId === tenantId && s.id === id);
    if (!staff) return null;

    let linkedUser = null;
    if (staff.userId) {
      linkedUser = await userRepository.findById(staff.userId);
    }

    return {
      ...staff,
      linkedUser,
    };
  }

  /**
   * Find staff member by Employee ID
   */
  async findByEmployeeId(tenantId, employeeId) {
    return this.memoryStaff.find(s => s.tenantId === tenantId && s.employeeId.toLowerCase() === employeeId.toLowerCase()) || null;
  }

  /**
   * Find staff member by QR Verify Token
   */
  async findByVerifyToken(verifyToken) {
    if (!verifyToken) return null;
    return this.memoryStaff.find(s => s.verifyToken === verifyToken) || null;
  }

  /**
   * Find staff member by Device Punch / RFID Card code
   */
  async findByDeviceCode(tenantId, deviceCode) {
    if (!deviceCode) return null;
    const clean = String(deviceCode).trim();
    return this.memoryStaff.find(s =>
      s.tenantId === tenantId &&
      (s.deviceCode === clean || s.employeeId === clean || s.phone === clean)
    ) || null;
  }

  /**
   * Create a new Staff Member (Default: HR Profile Only, hasSystemAccess = false)
   */
  async createStaff(tenantId, data, tenantCode = 'RMSC') {
    const id = data.id || `stf-${Date.now().toString().slice(-6)}`;
    const category = data.category || 'TEACHING';
    
    // Auto-generate employee code if missing
    let employeeId = data.employeeId;
    if (!employeeId) {
      const count = this.memoryStaff.filter(s => s.tenantId === tenantId).length + 1;
      const prefix = category === 'TEACHING' ? 'TCH' : 'STF';
      employeeId = `${tenantCode}-${prefix}-${String(count).padStart(3, '0')}`;
    }

    const verifyToken = data.verifyToken || `VRF-${employeeId}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newStaff = {
      id,
      tenantId,
      employeeId,
      category,
      fullName: data.fullName,
      fullNameBn: data.fullNameBn || data.fullName,
      designation: data.designation || (category === 'TEACHING' ? 'Assistant Teacher' : 'Support Staff'),
      designationBn: data.designationBn || data.designation,
      department: data.department || (category === 'TEACHING' ? 'General' : 'Administration'),
      gender: data.gender || 'MALE',
      phone: data.phone || null,
      email: data.email || null,
      nidNumber: data.nidNumber || null,
      bloodGroup: data.bloodGroup || 'B_POSITIVE',
      presentAddress: data.presentAddress || '',
      permanentAddress: data.permanentAddress || '',
      joiningDate: data.joiningDate ? new Date(data.joiningDate) : new Date(),
      employmentType: data.employmentType || 'PERMANENT',
      status: data.status || 'ACTIVE',
      photoUrl: data.photoUrl || null,
      deviceCode: data.deviceCode || `DEV-${employeeId}`,
      verifyToken,
      basicSalary: Number(data.basicSalary || 20000),
      houseRent: Number(data.houseRent || 5000),
      medicalAllowance: Number(data.medicalAllowance || 1500),
      transportAllowance: Number(data.transportAllowance || 1500),
      specialAllowance: Number(data.specialAllowance || 0),
      bankName: data.bankName || 'Cash',
      bankAccountNo: data.bankAccountNo || null,
      mobileBankingType: data.mobileBankingType || 'bKash',
      mobileBankingNo: data.mobileBankingNo || data.phone || null,
      hasSystemAccess: false,
      userId: null,
      customPermissions: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Parse custom permissions if passed as JSON string
    let parsedPermissions = data.customPermissions || null;
    if (typeof parsedPermissions === 'string') {
      try { parsedPermissions = JSON.parse(parsedPermissions); } catch (e) { parsedPermissions = null; }
    }

    // If grantAccessNow / grantLoginNow is requested during creation, immediately activate software login!
    if (data.grantAccessNow || data.grantLoginNow) {
      const assignedRole = data.role || (category === 'TEACHING' ? 'TEACHER' : 'OFFICE_STAFF');
      if (assignedRole === 'SUPER_ADMIN') {
        throw new Error('অননুমোদিত রোল: SUPER_ADMIN রোল প্রদান করা যাবে না।');
      }
      const user = await this._provisionUserForStaff(tenantId, newStaff, {
        email: data.loginEmail || data.email,
        phone: data.loginPhone || data.phone,
        password: data.password || 'admin123',
        role: assignedRole,
        customPermissions: parsedPermissions,
      });
      newStaff.hasSystemAccess = true;
      newStaff.userId = user.id;
      newStaff.role = assignedRole;
      newStaff.isPrimaryAdmin = assignedRole === 'INSTITUTE_ADMIN';
      newStaff.customPermissions = parsedPermissions;
    }

    this.memoryStaff.unshift(newStaff);
    logger.info(`[HrRepository] Created new StaffMember: ${newStaff.employeeId} (${newStaff.fullName}), SystemAccess: ${newStaff.hasSystemAccess}`);
    return newStaff;
  }

  /**
   * Update Staff Member details
   */
  async updateStaff(tenantId, id, data) {
    const staff = this.memoryStaff.find(s => s.tenantId === tenantId && s.id === id);
    if (!staff) throw new Error('Staff member not found');

    if (data.fullName !== undefined) staff.fullName = data.fullName;
    if (data.fullNameBn !== undefined) staff.fullNameBn = data.fullNameBn;
    if (data.designation !== undefined) staff.designation = data.designation;
    if (data.designationBn !== undefined) staff.designationBn = data.designationBn;
    if (data.department !== undefined) staff.department = data.department;
    if (data.category !== undefined) staff.category = data.category;
    if (data.gender !== undefined) staff.gender = data.gender;
    if (data.phone !== undefined) staff.phone = data.phone;
    if (data.email !== undefined) staff.email = data.email;
    if (data.nidNumber !== undefined) staff.nidNumber = data.nidNumber;
    if (data.bloodGroup !== undefined) staff.bloodGroup = data.bloodGroup;
    if (data.presentAddress !== undefined) staff.presentAddress = data.presentAddress;
    if (data.permanentAddress !== undefined) staff.permanentAddress = data.permanentAddress;
    if (data.employmentType !== undefined) staff.employmentType = data.employmentType;
    if (data.status !== undefined) staff.status = data.status;
    if (data.photoUrl !== undefined) staff.photoUrl = data.photoUrl;
    if (data.deviceCode !== undefined) staff.deviceCode = data.deviceCode;

    // Financial & Banking
    if (data.basicSalary !== undefined) staff.basicSalary = Number(data.basicSalary);
    if (data.houseRent !== undefined) staff.houseRent = Number(data.houseRent);
    if (data.medicalAllowance !== undefined) staff.medicalAllowance = Number(data.medicalAllowance);
    if (data.transportAllowance !== undefined) staff.transportAllowance = Number(data.transportAllowance);
    if (data.specialAllowance !== undefined) staff.specialAllowance = Number(data.specialAllowance);
    if (data.bankName !== undefined) staff.bankName = data.bankName;
    if (data.bankAccountNo !== undefined) staff.bankAccountNo = data.bankAccountNo;
    if (data.mobileBankingType !== undefined) staff.mobileBankingType = data.mobileBankingType;
    if (data.mobileBankingNo !== undefined) staff.mobileBankingNo = data.mobileBankingNo;

    staff.updatedAt = new Date();
    return staff;
  }

  /**
   * Delete or archive staff member
   */
  async deleteStaff(tenantId, id, actorUser = null) {
    const target = this.memoryStaff.find(s => s.tenantId === tenantId && s.id === id);
    if (!target) throw new Error('Staff member not found');

    if (actorUser && target.userId && target.userId === actorUser.id) {
      throw new Error('আপনি নিজের স্টাফ/অ্যাডমিন রেকর্ড মুছে ফেলতে পারবেন না।');
    }
    if ((target.isPrimaryAdmin || target.role === 'INSTITUTE_ADMIN') && (!actorUser || actorUser.role !== 'SUPER_ADMIN')) {
      throw new Error('প্রাথমিক অ্যাডমিনের (Primary Institute Admin) রেকর্ড মুছে ফেলা যাবে না।');
    }

    const idx = this.memoryStaff.findIndex(s => s.tenantId === tenantId && s.id === id);
    const [deleted] = this.memoryStaff.splice(idx, 1);

    // Also revoke user access if linked
    if (deleted.userId) {
      await userRepository.revokeUserSessionToken(deleted.userId);
    }
    return deleted;
  }

  /**
   * ON-DEMAND ACCESS PROVISIONING:
   * Grants system software login access to an existing offline staff member.
   */
  async grantAccess(tenantId, staffId, { email, phone, password, role, customPermissions }, actorUser = null) {
    const staff = this.memoryStaff.find(s => s.tenantId === tenantId && s.id === staffId);
    if (!staff) throw new Error('Staff member not found');

    const assignedRole = role || staff.role || (staff.category === 'TEACHING' ? 'TEACHER' : 'OFFICE_STAFF');
    if (assignedRole === 'SUPER_ADMIN') {
      throw new Error('অননুমোদিত রোল: SUPER_ADMIN রোল প্রদান করা যাবে না।');
    }
    if (actorUser?.role === 'CO_ADMIN' && (assignedRole === 'INSTITUTE_ADMIN' || assignedRole === 'CO_ADMIN')) {
      throw new Error('সাব-অ্যাডমিন অন্য অ্যাডমিন বা সাব-অ্যাডমিন রোল প্রদান করতে পারবে না।');
    }

    let parsedPermissions = customPermissions !== undefined ? customPermissions : staff.customPermissions;
    if (typeof parsedPermissions === 'string') {
      try { parsedPermissions = JSON.parse(parsedPermissions); } catch (e) { parsedPermissions = null; }
    }

    const user = await this._provisionUserForStaff(tenantId, staff, {
      email: email || staff.email,
      phone: phone || staff.phone,
      password: password || undefined,
      role: assignedRole,
      customPermissions: parsedPermissions,
    });

    staff.hasSystemAccess = true;
    staff.userId = user.id;
    staff.role = assignedRole;
    staff.isPrimaryAdmin = Boolean(staff.isPrimaryAdmin || assignedRole === 'INSTITUTE_ADMIN');
    staff.customPermissions = parsedPermissions || null;
    staff.updatedAt = new Date();

    logger.info(`[HrRepository] Granted system login access to Staff: ${staff.fullName} (${staff.employeeId}) with Role: ${assignedRole}`);
    return {
      success: true,
      staff: { ...staff, linkedUser: user },
      user,
    };
  }

  /**
   * ON-DEMAND ACCESS REVOCATION:
   * Revokes system login access without deleting HR, attendance, or payroll history!
   * Strictly prevents primary INSTITUTE_ADMIN from revoking their own access.
   */
  async revokeAccess(tenantId, staffId, actorUser = null) {
    const staff = this.memoryStaff.find(s => s.tenantId === tenantId && s.id === staffId);
    if (!staff) throw new Error('Staff member not found');

    // Guard 1: Prevent self-revocation
    if (actorUser && staff.userId && staff.userId === actorUser.id) {
      throw new Error('আপনি নিজের সফটওয়্যার লগইন এক্সেস বন্ধ করতে পারবেন না।');
    }

    // Guard 2: Prevent primary INSTITUTE_ADMIN lockout (unless SUPER_ADMIN explicitly overrides another user)
    if ((staff.isPrimaryAdmin || staff.role === 'INSTITUTE_ADMIN') && (!actorUser || actorUser.role !== 'SUPER_ADMIN')) {
      throw new Error('প্রতিষ্ঠানের প্রাথমিক অ্যাডমিনের (Primary Institute Admin) সফটওয়্যার লগইন এক্সেস বন্ধ করা যাবে না।');
    }

    if (staff.userId) {
      await userRepository.revokeUserSessionToken(staff.userId);
    }

    staff.hasSystemAccess = false;
    staff.accessRevokedAt = new Date();
    staff.updatedAt = new Date();

    logger.info(`[HrRepository] Revoked system login access for Staff: ${staff.fullName} (${staff.employeeId}). HR history preserved.`);
    return {
      success: true,
      staff,
    };
  }

  /**
   * UNIFIED ROLE & ACCESS MANAGEMENT:
   * Handles switching Software Login ON/OFF, assigning/changing Role,
   * updating granular permissions, and optional password update in one call.
   */
  async manageAccess(tenantId, staffId, payload = {}, actorUser = null) {
    const staff = this.memoryStaff.find(s => s.tenantId === tenantId && s.id === staffId);
    if (!staff) throw new Error('Staff member not found');

    const enableAccess =
      payload.hasSystemAccess === true ||
      payload.hasSystemAccess === 'true' ||
      payload.hasSystemAccess === 'on';

    if (!enableAccess) {
      return await this.revokeAccess(tenantId, staffId, actorUser);
    }

    // Prevent non-SuperAdmin from demoting primary Institute Admin
    const requestedRole = payload.role || staff.role || (staff.category === 'TEACHING' ? 'TEACHER' : 'OFFICE_STAFF');
    if (
      (staff.isPrimaryAdmin || staff.role === 'INSTITUTE_ADMIN') &&
      requestedRole !== 'INSTITUTE_ADMIN' &&
      actorUser?.role !== 'SUPER_ADMIN'
    ) {
      throw new Error('প্রাথমিক অ্যাডমিনের (Primary Institute Admin) রোল পরিবর্তন করা যাবে না।');
    }

    return await this.grantAccess(
      tenantId,
      staffId,
      {
        email: payload.email || staff.email,
        phone: payload.phone || staff.phone,
        password: payload.password && String(payload.password).trim() ? String(payload.password).trim() : undefined,
        role: requestedRole,
        customPermissions: payload.customPermissions,
      },
      actorUser
    );
  }

  /**
   * Reset Password for a Staff User
   */
  async resetPassword(tenantId, staffId, newPassword = null, autoGenerate = false) {
    const staff = this.memoryStaff.find(s => s.tenantId === tenantId && s.id === staffId);
    if (!staff) throw new Error('Staff member not found');
    if (!staff.hasSystemAccess || !staff.userId) {
      throw new Error('This staff member does not have active software login access.');
    }

    const generatedPassword = autoGenerate || !newPassword
      ? `RzX@${Math.floor(100000 + Math.random() * 900000)}`
      : newPassword;

    const user = await userRepository.findById(staff.userId);
    if (!user) throw new Error('Linked user account not found');

    user.passwordHash = bcrypt.hashSync(generatedPassword, 10);
    user.updatedAt = new Date();

    logger.info(`[HrRepository] Reset password for Staff User: ${staff.fullName} (${user.email || user.username})`);
    return {
      success: true,
      newPassword: generatedPassword,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
      },
    };
  }

  /**
   * Internal helper: Provisions or reactivates a user account in User catalog
   */
  async _provisionUserForStaff(tenantId, staff, credentials) {
    const email = (credentials.email || staff.email || '').trim().toLowerCase() || null;
    const phone = (credentials.phone || staff.phone || '').trim() || null;
    const password = credentials.password || 'admin123';
    const role = credentials.role || 'TEACHER';
    const customPermissions = credentials.customPermissions || null;

    if (!email && !phone) {
      throw new Error('একটি বৈধ ইমেইল অথবা মোবাইল নম্বর প্রদান করা আবশ্যক।');
    }

    // Check if user already linked
    if (staff.userId) {
      const existingUser = await userRepository.findById(staff.userId);
      if (existingUser) {
        existingUser.role = role;
        existingUser.status = 'ACTIVE';
        if (email) existingUser.email = email;
        if (phone) existingUser.phone = phone;
        if (credentials.password && String(credentials.password).trim().length >= 6) {
          existingUser.passwordHash = bcrypt.hashSync(String(credentials.password).trim(), 10);
        }
        existingUser.customPermissions = customPermissions;
        existingUser.updatedAt = new Date();
        return existingUser;
      }
    }

    // Check for email collision
    if (email) {
      const collision = await userRepository.findByUsernameOrEmail(tenantId, email);
      if (collision && collision.id !== staff.userId) {
        // Reuse or link user if it belongs to the same person
        collision.role = role;
        collision.status = 'ACTIVE';
        collision.passwordHash = bcrypt.hashSync(password, 10);
        collision.customPermissions = customPermissions;
        return collision;
      }
    }

    // Create fresh user in UserRepository
    const newUser = await userRepository.createUser({
      tenantId,
      username: (email ? email.split('@')[0] : staff.employeeId.toLowerCase()).replace(/[^a-z0-9_]/gi, '_'),
      email,
      phone,
      fullName: staff.fullName,
      fullNameBn: staff.fullNameBn || staff.fullName,
      designation: staff.designation,
      gender: staff.gender,
      role,
      password,
      status: 'ACTIVE',
      customPermissions,
    });

    return newUser;
  }

  // ==========================================
  // LEAVE MANAGEMENT
  // ==========================================

  async listLeaves(tenantId, filters = {}) {
    let leaves = this.memoryLeaves.filter(l => l.tenantId === tenantId);
    if (filters.status && filters.status !== 'ALL') {
      leaves = leaves.filter(l => l.status === filters.status);
    }
    if (filters.staffId) {
      leaves = leaves.filter(l => l.staffId === filters.staffId);
    }
    return leaves.map(l => {
      const staff = this.memoryStaff.find(s => s.id === l.staffId);
      return {
        ...l,
        staff,
      };
    }).sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));
  }

  async applyLeave(tenantId, staffId, leaveData) {
    const staff = this.memoryStaff.find(s => s.tenantId === tenantId && s.id === staffId);
    if (!staff) throw new Error('Staff member not found');

    const startDate = new Date(leaveData.startDate);
    const endDate = new Date(leaveData.endDate || leaveData.startDate);
    const timeDiff = Math.abs(endDate.getTime() - startDate.getTime());
    const totalDays = Math.max(1, Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1);
    const requestedHours = leaveData.hours ? Number(leaveData.hours) : totalDays * 8;
    const maxDirectGrantHours = leaveData.maxDirectGrantHours !== undefined
      ? Number(leaveData.maxDirectGrantHours)
      : 6;
    const maxDirectGrantDays = Number(leaveData.maxDirectGrantDays ?? 1);
    const withinDirectLimit = requestedHours <= maxDirectGrantHours && totalDays <= maxDirectGrantDays;
    const canAutoApprove = Boolean(leaveData.autoApprove) && (withinDirectLimit || Boolean(leaveData.isSeniorApprover));
    const approvalTier = withinDirectLimit ? 'TIER_1_DIRECT' : 'TIER_2_APPROVER';

    const newLeave = {
      id: `lv-${Date.now().toString().slice(-6)}`,
      tenantId,
      staffId,
      leaveType: leaveData.leaveType || 'CASUAL',
      startDate,
      endDate,
      totalDays,
      requestedHours,
      maxDirectGrantHours,
      maxDirectGrantDays,
      approvalTier,
      approverUserId: withinDirectLimit ? null : (leaveData.approverUserId || null),
      designatedApproverRole: withinDirectLimit ? null : (leaveData.designatedApproverRole || 'INSTITUTE_ADMIN'),
      reason: leaveData.reason || 'জরুরি ব্যক্তিগত ছুটি',
      status: canAutoApprove ? 'APPROVED' : (withinDirectLimit ? 'PENDING' : 'PENDING_APPROVAL'),
      appliedAt: new Date(),
      approvedBy: canAutoApprove ? (leaveData.approvedBy || 'Direct Teacher/Staff Grant') : null,
      approvedAt: canAutoApprove ? new Date() : null,
      adminRemarks: leaveData.adminRemarks || (!withinDirectLimit ? `অতিরিক্ত ছুটি (${requestedHours} ঘন্টা > ${maxDirectGrantHours} ঘন্টা) — অনুমোদকের নিকট প্রেরিত` : null),
    };

    this.memoryLeaves.unshift(newLeave);
    return newLeave;
  }

  async updateLeaveStatus(tenantId, leaveId, status, adminRemarks = '', approvedBy = 'Admin') {
    const leave = this.memoryLeaves.find(l => l.tenantId === tenantId && l.id === leaveId);
    if (!leave) throw new Error('Leave application not found');

    leave.status = status; // APPROVED or REJECTED
    leave.adminRemarks = adminRemarks;
    if (status === 'APPROVED') {
      leave.approvedBy = approvedBy;
      leave.approvedAt = new Date();
    }
    return leave;
  }

  async getLeaveBalances(tenantId, staffId, year = new Date().getFullYear()) {
    const leaves = this.memoryLeaves.filter(l =>
      l.tenantId === tenantId &&
      l.staffId === staffId &&
      l.status === 'APPROVED' &&
      new Date(l.startDate).getFullYear() === year
    );

    const usedCasual = leaves.filter(l => l.leaveType === 'CASUAL').reduce((sum, l) => sum + l.totalDays, 0);
    const usedSick = leaves.filter(l => l.leaveType === 'SICK').reduce((sum, l) => sum + l.totalDays, 0);
    const usedEarned = leaves.filter(l => l.leaveType === 'EARNED').reduce((sum, l) => sum + l.totalDays, 0);

    return {
      casual: { total: 10, used: usedCasual, remaining: Math.max(0, 10 - usedCasual) },
      sick: { total: 14, used: usedSick, remaining: Math.max(0, 14 - usedSick) },
      earned: { total: 15, used: usedEarned, remaining: Math.max(0, 15 - usedEarned) },
    };
  }

  // ==========================================
  // STAFF ATTENDANCE
  // ==========================================

  async getDailyAttendance(tenantId, date) {
    const dateStr = String(date).split('T')[0];
    const staffList = await this.listStaff(tenantId, { status: 'ACTIVE' });
    const attendanceLogs = this.memoryAttendance.filter(a => a.tenantId === tenantId && a.date === dateStr);

    return staffList.map(s => {
      const log = attendanceLogs.find(a => a.staffId === s.id);
      return {
        staff: s,
        attendance: log || {
          status: 'UNMARKED',
          checkInTime: null,
          checkOutTime: null,
          method: 'MANUAL',
          remarks: null,
        },
      };
    });
  }

  async saveDailyAttendance(tenantId, date, records = []) {
    const dateStr = String(date).split('T')[0];
    const results = [];

    for (const rec of records) {
      let existing = this.memoryAttendance.find(a => a.tenantId === tenantId && a.staffId === rec.staffId && a.date === dateStr);
      if (existing) {
        existing.status = rec.status;
        existing.remarks = rec.remarks || existing.remarks;
        results.push(existing);
      } else {
        const newLog = {
          id: `att-stf-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`,
          tenantId,
          staffId: rec.staffId,
          date: dateStr,
          status: rec.status || 'PRESENT',
          checkInTime: rec.checkInTime || (rec.status === 'PRESENT' ? new Date() : null),
          checkOutTime: rec.checkOutTime || null,
          method: rec.method || 'MANUAL',
          deviceSn: rec.deviceSn || null,
          remarks: rec.remarks || null,
        };
        this.memoryAttendance.unshift(newLog);
        results.push(newLog);
      }
    }

    return results;
  }

  async logDevicePunch(tenantId, staffId, punchTime = new Date(), method = 'BIOMETRIC_FINGERPRINT', deviceSn = null) {
    const dateStr = new Date(punchTime).toISOString().split('T')[0];
    let log = this.memoryAttendance.find(a => a.tenantId === tenantId && a.staffId === staffId && a.date === dateStr);

    if (log) {
      log.checkOutTime = punchTime;
      log.remarks = log.remarks ? `${log.remarks} | চেক-আউট পাঞ্চ` : 'পাঞ্চ রেকর্ড আপডেট';
    } else {
      log = {
        id: `att-stf-punch-${Date.now()}`,
        tenantId,
        staffId,
        date: dateStr,
        status: 'PRESENT',
        checkInTime: punchTime,
        checkOutTime: null,
        method,
        deviceSn,
        remarks: 'ডিভাইস অটো-পাঞ্চ',
      };
      this.memoryAttendance.unshift(log);
    }
    return log;
  }

  async getMonthlyAttendanceSummary(tenantId, staffId, month, year) {
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    const logs = this.memoryAttendance.filter(a =>
      a.tenantId === tenantId &&
      a.staffId === staffId &&
      a.date.startsWith(prefix)
    );

    const presentDays = logs.filter(l => l.status === 'PRESENT').length;
    const lateDays = logs.filter(l => l.status === 'LATE').length;
    const leaveDays = logs.filter(l => l.status === 'LEAVE').length;
    const absentDays = logs.filter(l => l.status === 'ABSENT').length;

    return {
      presentDays,
      lateDays,
      leaveDays,
      absentDays,
      totalLoggedDays: logs.length,
    };
  }
}

export default new HrRepository();
