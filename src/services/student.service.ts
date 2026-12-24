/**
 * Student Service
 * Coordinates student admissions, dynamic conditional fields per institution type,
 * auto-generates unique Student IDs, and produces verifiable Digital ID Cards & Testimonials with QR Codes.
 */

const _studentRepository_mod = require('../repositories/student.repository');


const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _userRepository_mod = require('../repositories/user.repository');

const userRepository = _userRepository_mod?.default || _userRepository_mod;
const _documentSettingsRepository_mod = require('../repositories/documentSettings.repository');

const documentSettingsRepository = _documentSettingsRepository_mod?.default || _documentSettingsRepository_mod;
const { INSTITUTE_TYPES, INSTITUTE_METADATA } = require('../config/constants');
const { qrService, generateQRCodeDataURI } = require('./qrService');
const { toBanglaNumber, formatDate } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class StudentService {
  /**
   * Admits a new student with conditional fields based on institution type
   */
  async admitStudent(tenant, input, file = null) {
    const tenantId = tenant.id;
    const instituteType = tenant.instituteType;
    const year = input.admissionYear || new Date().getFullYear();

    // 0. Enforce student capacity quota limit (Step 27)
    const limit = Number(tenant.maxStudentsLimit !== undefined ? tenant.maxStudentsLimit : (tenant.max_students_limit !== undefined ? tenant.max_students_limit : 0));
    if (limit > 0) {
      const activeCount = await studentRepository.countActiveStudents(tenantId);
      if (activeCount >= limit) {
        const toBn = (n) => String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
        const quotaErr = new Error(`আপনার প্যাকেজের সর্বোচ্চ শিক্ষার্থী সীমা (${toBn(limit)} জন) পূর্ণ হয়ে গেছে। আরও শিক্ষার্থী যুক্ত করতে অনুগ্রহ করে RizeX সাপোর্টের সাথে যোগাযোগ করে প্যাকেজ আপগ্রেড করুন।`);
        quotaErr.code = 'STUDENT_QUOTA_EXCEEDED';
        quotaErr.status = 403;
        throw quotaErr;
      }
    }

    // 1. Calculate roll number if not manually provided
    const nextRoll = input.rollNumber
      ? parseInt(input.rollNumber, 10)
      : await studentRepository.getNextRollNumber(tenantId, input.academicYearId, input.classId, input.sectionId);

    // 2. Generate unique Student ID: [TENANT_CODE]-[YEAR]-[ROLL]
    const studentIdCode = studentRepository.generateStudentIdCode(tenant.code, year, nextRoll);

    // 3. Process conditional fields based on institution type
    let groupInfo = null;
    let qawmiDetails = null;

    if (instituteType === INSTITUTE_TYPES.KINDERGARTEN_HIGH_SCHOOL) {
      if (input.stream) {
        groupInfo = {
          stream: input.stream,
          streamBn: input.stream === 'SCIENCE' ? 'বিজ্ঞান বিভাগ' : input.stream === 'BUSINESS_STUDIES' ? 'ব্যবসায় শিক্ষা' : 'মানবিক বিভাগ',
          compulsoryElectives: input.compulsoryElectives ? [].concat(input.compulsoryElectives) : [],
          fourthSubject: input.fourthSubject || null,
        };
      }
    } else if (instituteType === INSTITUTE_TYPES.COLLEGE) {
      groupInfo = {
        stream: input.stream || 'SCIENCE',
        streamBn: input.stream === 'SCIENCE' ? 'বিজ্ঞান বিভাগ' : input.stream === 'BUSINESS_STUDIES' ? 'ব্যবসায় শিক্ষা' : 'মানবিক বিভাগ',
        compulsoryElectives: input.compulsoryElectives ? [].concat(input.compulsoryElectives) : [],
        fourthSubject: input.fourthSubject || 'Biology (৪র্থ বিষয়)',
        collegeAdmissionRoll: input.collegeAdmissionRoll || `COL-${nextRoll}`,
      };
    } else if (instituteType === INSTITUTE_TYPES.ALIA_MADRASA) {
      groupInfo = {
        stream: input.stream || 'GENERAL',
        streamBn: input.stream === 'SCIENCE' ? 'বিজ্ঞান বিভাগ' : input.stream === 'MUZABBID' ? 'মুজাব্বিদ বিভাগ' : 'সাধারণ বিভাগ',
        arabicName: input.fullNameAr || '',
      };
    } else if (instituteType === INSTITUTE_TYPES.QAWMI_MADRASA) {
      qawmiDetails = {
        marhala: input.marhala || 'HIFZUL_QURAN',
        marhalaBn: input.marhalaBn || 'হিফজুল কুরআন বিভাগ',
        totalParasMemorized: parseInt(input.totalParasMemorized, 10) || 0,
        currentPara: parseInt(input.currentPara, 10) || 1,
        dailySabaqAveragePages: Number(input.dailySabaqAveragePages) || 1.0,
        boardRegistrationNo: input.boardRegistrationNo || null,
      };
    }

    // 4. Resolve class and section names
    const academicData = await academicRepository.getDashboardData(tenantId, instituteType);
    const matchedClass = (academicData.classes || []).find(c => c.id === input.classId);
    const className = matchedClass ? matchedClass.name : (input.className || 'Class');
    const classNameBn = matchedClass ? matchedClass.nameBn : className;

    // 5. Determine avatar URL (uploaded file, or provided URL, or null if no photo)
    const avatarUrl = file?.url || input.avatarUrl || input.photoUrl || input.photo_url || null;

    const studentEmail = (input.student_email || input.studentEmail || input.email || '').trim() || null;
    const guardianEmail = (input.guardian_email || input.guardianEmail || '').trim() || null;

    const admissionPayload = {
      ...input,
      studentIdCode,
      rollNumber: nextRoll,
      className,
      classNameBn,
      groupInfo,
      qawmiDetails,
      avatarUrl,
      studentEmail,
      guardianEmail,
    };

    const newStudent = await studentRepository.createAdmission(tenantId, admissionPayload);
    logger.info(`Student admission processed successfully: ${studentIdCode} for ${tenant.name}`);

    // Step 24: Persist initial recurring fee overrides & discounts if provided
    const feeConfigsData = input.feeConfigs || input.fee_configs;
    if (feeConfigsData) {
      try {
        const _feeService_mod = require('./fee.service');

        const feeService = _feeService_mod?.default || _feeService_mod;
        await feeService.saveStudentFeeConfigsBulk(tenantId, newStudent.id, feeConfigsData);
      } catch (err) {
        logger.warn(`Could not save initial fee configs for student ${newStudent.id}:`, err.message);
      }
    }

    // Auto-generate login credentials for Student and Guardian (Step 14 & Step 22)
    try {
      const finalStudentEmail = studentEmail || `${studentIdCode.toLowerCase().replace(/[^a-z0-9]/g, '')}@${tenant.subdomain || 'school'}.rizexems.com`;
      await userRepository.createUser({
        tenantId,
        username: studentIdCode,
        email: finalStudentEmail,
        phone: input.phone || null,
        fullName: input.fullName || input.name || input.fullNameBn || studentIdCode,
        fullNameBn: input.fullNameBn || input.fullName || input.name || studentIdCode,
        role: 'STUDENT',
        gender: input.gender || 'MALE',
        password: 'student123',
        studentIdCode,
        avatarUrl,
      });

      // Handle Guardian Account
      const guardianPhone = input.guardianPhone || input.emergencyContact || input.fatherPhone || input.phone;
      const cleanPhone = guardianPhone ? String(guardianPhone).trim() : null;
      let guardianUser = null;

      // Check existing guardian by guardianEmail or cleanPhone within tenant
      if (guardianEmail) {
        guardianUser = await userRepository.findByUsernameOrEmail(tenantId, guardianEmail);
      }
      if (!guardianUser && cleanPhone) {
        guardianUser = await userRepository.findByUsernameOrEmail(tenantId, cleanPhone);
      }

      if (guardianUser && (guardianUser.role === 'PARENT' || guardianUser.role === 'GUARDIAN')) {
        if (!guardianUser.linkedChildren) guardianUser.linkedChildren = [];
        if (!guardianUser.linkedChildren.includes(studentIdCode)) {
          guardianUser.linkedChildren.push(studentIdCode);
        }
        if (guardianEmail && (!guardianUser.email || guardianUser.email.includes('guardian_'))) {
          guardianUser.email = guardianEmail;
        }
      } else if (guardianEmail || cleanPhone) {
        const guardianUsername = guardianEmail ? guardianEmail.split('@')[0] : `guardian_${cleanPhone || Date.now()}`;
        guardianUser = await userRepository.createUser({
          tenantId,
          username: guardianUsername,
          email: guardianEmail || (cleanPhone ? `guardian_${cleanPhone}@${tenant.subdomain || 'school'}.rizexems.com` : null),
          phone: cleanPhone,
          fullName: input.guardianName || input.fatherName || `${input.fullName || 'Student'}'s Guardian`,
          fullNameBn: input.guardianNameBn || `${input.fullNameBn || input.fullName || 'শিক্ষার্থী'}-এর অভিভাবক`,
          role: 'PARENT',
          gender: 'MALE',
          password: 'guardian123',
          linkedChildren: [studentIdCode],
        });
      }

      newStudent.credentials = {
        student: { username: studentIdCode, email: finalStudentEmail, password: 'student123' },
        guardian: guardianUser ? { username: guardianUser.phone || guardianUser.username, email: guardianUser.email, password: 'guardian123' } : null,
      };
    } catch (authErr) {
      logger.warn(`Auto-account generation warning for ${studentIdCode}: ${authErr.message}`);
    }

    return newStudent;
  }

  /**
   * Updates existing student with new data and optional uploaded photo
   */
  async updateStudent(tenant, studentId, input, file = null) {
    const tenantId = tenant.id;
    const instituteType = tenant.instituteType;

    // 1. Resolve class names if classId changed
    let className = input.className;
    let classNameBn = input.classNameBn;
    if (input.classId) {
      const academicData = await academicRepository.getDashboardData(tenantId, instituteType);
      const matchedClass = (academicData.classes || []).find(c => c.id === input.classId);
      if (matchedClass) {
        className = matchedClass.name;
        classNameBn = matchedClass.nameBn;
      }
    }

    // 2. Process conditional institution fields
    let groupInfo = undefined;
    let qawmiDetails = undefined;

    if (instituteType === INSTITUTE_TYPES.KINDERGARTEN_HIGH_SCHOOL && input.stream) {
      groupInfo = {
        stream: input.stream,
        streamBn: input.stream === 'SCIENCE' ? 'বিজ্ঞান বিভাগ' : input.stream === 'BUSINESS_STUDIES' ? 'ব্যবসায় শিক্ষা' : 'মানবিক বিভাগ',
        compulsoryElectives: input.compulsoryElectives ? [].concat(input.compulsoryElectives) : undefined,
        fourthSubject: input.fourthSubject,
      };
    } else if (instituteType === INSTITUTE_TYPES.COLLEGE && input.stream) {
      groupInfo = {
        stream: input.stream,
        streamBn: input.stream === 'SCIENCE' ? 'বিজ্ঞান বিভাগ' : input.stream === 'BUSINESS_STUDIES' ? 'ব্যবসায় শিক্ষা' : 'মানবিক বিভাগ',
        fourthSubject: input.fourthSubject,
        collegeAdmissionRoll: input.collegeAdmissionRoll,
      };
    } else if (instituteType === INSTITUTE_TYPES.QAWMI_MADRASA && input.marhala) {
      qawmiDetails = {
        marhala: input.marhala,
        totalParasMemorized: input.totalParasMemorized !== undefined ? parseInt(input.totalParasMemorized, 10) : undefined,
        currentPara: input.currentPara !== undefined ? parseInt(input.currentPara, 10) : undefined,
        dailySabaqAveragePages: input.dailySabaqAveragePages ? Number(input.dailySabaqAveragePages) : undefined,
        boardRegistrationNo: input.boardRegistrationNo,
      };
    }

    // 3. Update payload
    const studentEmail = (input.student_email || input.studentEmail || input.email || '').trim() || undefined;
    const guardianEmail = (input.guardian_email || input.guardianEmail || '').trim() || undefined;

    const updatePayload = {
      ...input,
      className,
      classNameBn,
      groupInfo,
      qawmiDetails,
      studentEmail,
      guardianEmail,
    };

    // If photo was uploaded, set custom avatarUrl; otherwise preserve or nullify if explicitly set
    if (file && file.url) {
      updatePayload.avatarUrl = file.url;
    } else if (input.avatarUrl !== undefined) {
      updatePayload.avatarUrl = input.avatarUrl || null;
    }

    const updatedStudent = await studentRepository.updateStudent(tenantId, studentId, updatePayload);
    logger.info(`Student updated: ${updatedStudent.studentIdCode} for tenant ${tenant.name}`);

    // Step 24: Persist updated recurring fee overrides & discounts if provided
    const feeConfigsData = input.feeConfigs || input.fee_configs;
    if (feeConfigsData) {
      try {
        const _feeService_mod = require('./fee.service');

        const feeService = _feeService_mod?.default || _feeService_mod;
        await feeService.saveStudentFeeConfigsBulk(tenantId, studentId, feeConfigsData);
      } catch (err) {
        logger.warn(`Could not update fee configs for student ${studentId}:`, err.message);
      }
    }

    // Synchronize Student & Guardian account emails
    try {
      if (studentEmail) {
        const studentUser = await userRepository.findByUsernameOrEmail(tenantId, updatedStudent.studentIdCode);
        if (studentUser) {
          studentUser.email = studentEmail;
        }
      }

      if (guardianEmail || input.fatherPhone) {
        let guardianUser = guardianEmail ? await userRepository.findByUsernameOrEmail(tenantId, guardianEmail) : null;
        if (!guardianUser && input.fatherPhone) {
          guardianUser = await userRepository.findByUsernameOrEmail(tenantId, input.fatherPhone);
        }
        if (guardianUser && (guardianUser.role === 'PARENT' || guardianUser.role === 'GUARDIAN')) {
          if (guardianEmail) guardianUser.email = guardianEmail;
          if (!guardianUser.linkedChildren) guardianUser.linkedChildren = [];
          if (!guardianUser.linkedChildren.includes(updatedStudent.studentIdCode)) {
            guardianUser.linkedChildren.push(updatedStudent.studentIdCode);
          }
        } else if (guardianEmail) {
          await userRepository.createUser({
            tenantId,
            username: guardianEmail.split('@')[0],
            email: guardianEmail,
            phone: input.fatherPhone || null,
            fullName: input.fatherName || `${updatedStudent.user.fullName}'s Guardian`,
            fullNameBn: input.fatherNameBn || `${updatedStudent.user.fullNameBn || updatedStudent.user.fullName}-এর অভিভাবক`,
            role: 'PARENT',
            password: 'guardian123',
            linkedChildren: [updatedStudent.studentIdCode],
          });
        }
      }
    } catch (authSyncErr) {
      logger.warn(`Auth syncing error on student update: ${authSyncErr.message}`);
    }

    return updatedStudent;
  }

  /**
   * Lists students with search, filters, and pagination
   */
  async listStudents(tenantId, query = {}) {
    return studentRepository.findStudents(tenantId, query);
  }

  /**
   * Retrieves single student profile with full details
   */
  async getStudentProfile(tenantId, studentId) {
    const student = await studentRepository.findByIdWithDetails(tenantId, studentId);
    if (!student) {
      const error = new Error('Student not found');
      error.status = 404;
      throw error;
    }

    try {
      const _feeService_mod = require('./fee.service');

      const feeService = _feeService_mod?.default || _feeService_mod;
      student.feeConfigs = await feeService.getStudentFeeConfigs(tenantId, studentId);
      student.feeCalculation = await feeService.calculateStudentPayable(tenantId, studentId);
    } catch (e) {
      student.feeConfigs = [];
      student.feeCalculation = null;
    }

    return student;
  }

  /**
   * Generates printable Digital ID Card with QR Code and verification URL
   */
  async getIdCardData(tenant, studentId, req = null) {
    const student = await this.getStudentProfile(tenant.id, studentId);
    const activeEnrollment = student.enrollments && student.enrollments[0];
    const guardian = student.guardians && student.guardians[0];

    // Dynamic scannable QR Code with cryptographic verification token
    const qrResult = await qrService.generateStudentIdCardQR(student, tenant, req);
    const qrCodeDataURI = qrResult.qrCodeDataURI;
    const verifyUrl = qrResult.verifyUrl;

    const settings = await documentSettingsRepository.getSettings(tenant.id, tenant);

    return {
      settings,
      tenant: {
        name: tenant.name,
        nameBn: tenant.nameBn || tenant.name,
        code: tenant.code,
        logoUrl: tenant.logoUrl,
        primaryColor: settings.idCardPrimaryColor || tenant.primaryColor || '#4f46e5',
        secondaryColor: settings.idCardSecondaryColor || tenant.secondaryColor || '#0f172a',
        phone: tenant.phone,
        address: tenant.addressLine1,
        eiinNumber: tenant.eiinNumber,
      },
      student: {
        id: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user?.fullName || '—',
        fullNameBn: student.user?.fullNameBn || student.user?.fullName || '—',
        avatarUrl: student.user?.avatarUrl || null,
        gender: student.gender || student.user?.gender || 'MALE',
        className: activeEnrollment ? (activeEnrollment.academicClass ? activeEnrollment.academicClass.name : activeEnrollment.className) : 'N/A',
        classNameBn: activeEnrollment ? (activeEnrollment.academicClass ? activeEnrollment.academicClass.nameBn : activeEnrollment.classNameBn) : 'N/A',
        sectionName: activeEnrollment ? (activeEnrollment.section ? activeEnrollment.section.name : activeEnrollment.sectionName) : 'A',
        rollNumber: activeEnrollment ? activeEnrollment.rollNumber : 1,
        rollNumberBn: activeEnrollment ? toBanglaNumber(activeEnrollment.rollNumber) : '১',
        bloodGroup: student.bloodGroup ? student.bloodGroup.replace('_', ' ') : 'N/A',
        emergencyPhone: student.emergencyPhone || (guardian ? guardian.fatherPhone : 'N/A'),
        fatherName: guardian ? guardian.fatherName : '',
        fatherNameBn: guardian ? guardian.fatherNameBn : '',
        presentAddress: student.presentAddress,
        rfidCardNumber: student.rfidCardNumber,
        validUntil: `December ${new Date().getFullYear()}`,
      },
      qrCodeDataURI,
      verifyUrl,
    };
  }

  /**
   * Generates formal institutional Testimonial (প্রশংসাপত্র / Character Certificate) with QR Code
   */
  async getTestimonialData(tenant, studentId, options = {}, req = null) {
    const student = await this.getStudentProfile(tenant.id, studentId);
    const activeEnrollment = student.enrollments && student.enrollments[0];
    const guardian = student.guardians && student.guardians[0];

    const certificateSerial = `TEST-${tenant.code}-${new Date().getFullYear()}-${student.studentIdCode.split('-').pop()}`;
    const qrResult = await qrService.generateCertificateQR(certificateSerial, student, tenant, req);
    const qrCodeDataURI = qrResult.qrCodeDataURI;
    const verifyUrl = qrResult.verifyUrl;
    const className = activeEnrollment ? (activeEnrollment.academicClass ? activeEnrollment.academicClass.name : activeEnrollment.className) : 'Class 10';
    const classNameBn = activeEnrollment ? (activeEnrollment.academicClass ? activeEnrollment.academicClass.nameBn : activeEnrollment.classNameBn) : 'দশম শ্রেণি';

    const settings = await documentSettingsRepository.getSettings(tenant.id, tenant);

    return {
      settings,
      tenant,
      student,
      guardian,
      certificateSerial,
      className,
      classNameBn,
      session: `${new Date().getFullYear() - 1} - ${new Date().getFullYear()}`,
      issueDateBn: toBanglaNumber(formatDate(new Date(), 'bn')),
      issueDateEn: formatDate(new Date(), 'en'),
      gpa: options.gpa || '5.00',
      gpaBn: toBanglaNumber(options.gpa || '5.00'),
      conduct: options.conduct || 'উত্তম ও সন্তোষজনক (Excellent)',
      qrCodeDataURI,
      verifyUrl,
    };
  }

  /**
   * Generates Examination Admit Card (প্রবেশপত্র) with student photo and QR Code
   */
  async getAdmitCardData(tenant, studentId, options = {}, req = null) {
    const student = await this.getStudentProfile(tenant.id, studentId);
    const activeEnrollment = student.enrollments && student.enrollments[0];
    const guardian = student.guardians && student.guardians[0];

    const examTitle = options.examTitle || 'বার্ষিক পরীক্ষা ২০২৬ (Annual Examination 2026)';
    const examYear = options.examYear || new Date().getFullYear();
    const examRoll = options.examRoll || (activeEnrollment ? String(activeEnrollment.rollNumber).padStart(4, '0') : '0001');

    const exam = { id: options.examId || 'exam-annual-2026', title: examTitle };
    const qrResult = await qrService.generateAdmitCardQR(student, exam, tenant, req);
    const qrCodeDataURI = qrResult.qrCodeDataURI;
    const verifyUrl = qrResult.verifyUrl;

    const settings = await documentSettingsRepository.getSettings(tenant.id, tenant);

    return {
      settings,
      tenant: {
        name: tenant.name,
        nameBn: tenant.nameBn || tenant.name,
        code: tenant.code,
        logoUrl: tenant.logoUrl,
        primaryColor: tenant.primaryColor || '#4f46e5',
        phone: tenant.phone,
        address: tenant.addressLine1,
      },
      student: {
        id: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user?.fullName || '—',
        fullNameBn: student.user?.fullNameBn || student.user?.fullName || '—',
        avatarUrl: student.user?.avatarUrl || null,
        gender: student.gender || student.user?.gender || 'MALE',
        className: activeEnrollment ? (activeEnrollment.academicClass ? activeEnrollment.academicClass.name : activeEnrollment.className) : 'Class 10',
        classNameBn: activeEnrollment ? (activeEnrollment.academicClass ? activeEnrollment.academicClass.nameBn : activeEnrollment.classNameBn) : 'দশম শ্রেণি',
        sectionName: activeEnrollment ? (activeEnrollment.section ? activeEnrollment.section.name : activeEnrollment.sectionName) : 'A',
        rollNumber: activeEnrollment ? activeEnrollment.rollNumber : 1,
        rollNumberBn: activeEnrollment ? toBanglaNumber(activeEnrollment.rollNumber) : '১',
        fatherName: guardian ? guardian.fatherNameBn || guardian.fatherName : 'N/A',
        motherName: guardian ? guardian.motherNameBn || guardian.motherName : 'N/A',
      },
      exam: {
        title: examTitle,
        year: examYear,
        roll: examRoll,
        center: options.center || 'মূল ক্যাম্পাস পরীক্ষা কেন্দ্র (Main Campus)',
        roomNumber: options.roomNumber || 'কক্ষ নং: ২০৪',
      },
      qrCodeDataURI,
      verifyUrl,
    };
  }

  /**
   * Generates Academic Marksheet / Transcript (নম্বরপত্র / গ্রেডশীট) with student photo and QR Code
   */
  async getMarksheetData(tenant, studentId, options = {}) {
    const student = await this.getStudentProfile(tenant.id, studentId);
    const activeEnrollment = student.enrollments && student.enrollments[0];

    const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
    const verifyUrl = `http://${tenant.subdomain}.${baseDomain}/verify/student/${student.id}`;
    const qrCodeDataURI = generateQRCodeDataURI(verifyUrl, { size: 140 });

    const className = activeEnrollment ? (activeEnrollment.academicClass ? activeEnrollment.academicClass.name : activeEnrollment.className) : 'Class 10';
    const classNameBn = activeEnrollment ? (activeEnrollment.academicClass ? activeEnrollment.academicClass.nameBn : activeEnrollment.classNameBn) : 'দশম শ্রেণি';

    const settings = await documentSettingsRepository.getSettings(tenant.id, tenant);

    const subjects = options.subjects || [
      { code: '101', name: 'বাংলা (Bangla)', marks: 88, grade: 'A+', gpa: 5.0 },
      { code: '107', name: 'ইংরেজি (English)', marks: 82, grade: 'A+', gpa: 5.0 },
      { code: '109', name: 'গণিত (Mathematics)', marks: 95, grade: 'A+', gpa: 5.0 },
      { code: '136', name: 'পদার্থবিজ্ঞান (Physics)', marks: 85, grade: 'A+', gpa: 5.0 },
      { code: '137', name: 'রসায়ন (Chemistry)', marks: 89, grade: 'A+', gpa: 5.0 },
      { code: '126', name: 'উচ্চতর গণিত (Higher Math)', marks: 92, grade: 'A+', gpa: 5.0 },
    ];

    return {
      settings,
      tenant,
      student: {
        id: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user?.fullName || '—',
        fullNameBn: student.user?.fullNameBn || student.user?.fullName || '—',
        avatarUrl: student.user?.avatarUrl || null,
        gender: student.gender || student.user?.gender || 'MALE',
        className,
        classNameBn,
        sectionName: activeEnrollment ? (activeEnrollment.section ? activeEnrollment.section.name : activeEnrollment.sectionName) : 'A',
        rollNumber: activeEnrollment ? activeEnrollment.rollNumber : 1,
        rollNumberBn: activeEnrollment ? toBanglaNumber(activeEnrollment.rollNumber) : '১',
      },
      examName: options.examName || 'বার্ষিক মূল্যায়ন পরীক্ষা ২০২৬ (Annual Assessment 2026)',
      subjects,
      totalMarks: 531,
      maxMarks: 600,
      gpa: '5.00',
      gpaBn: '৫.০০',
      grade: 'A+',
      resultStatus: 'PASSED (উত্তীর্ণ)',
      qrCodeDataURI,
      verifyUrl,
    };
  }
}

export default new StudentService();
