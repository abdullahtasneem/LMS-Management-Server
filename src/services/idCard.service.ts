/**
 * Multi-Template Standard ID Card ID Card Engine Service (Step 29)
 * - Generates scannable Code128B vector SVG barcodes (zero external dependencies)
 * - Generates dynamic QR codes linking to /verify/student/:token or /verify/staff/:token
 * - Normalizes Student & Staff profiles with strict photo/gender silhouette fallback rules
 * - Prepares bulk A4 Standard ID Card print batches filtered by Class, Section, or Staff Category
 */

const _idCardConfigRepository_mod = require('../repositories/idCardConfig.repository');


const idCardConfigRepository = _idCardConfigRepository_mod?.default || _idCardConfigRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _hrRepository_mod = require('../repositories/hr.repository');

const hrRepository = _hrRepository_mod?.default || _hrRepository_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const { qrService } = require('./qrService');
const { hasCustomPhoto } = require('../utils/avatarHelper');

/**
 * Standard Code 128 Pattern Table (0..106)
 * Each entry encodes 3 bars and 3 spaces (Stop pattern 106 has 7 elements)
 */
const CODE128_PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

/**
 * Generates an inline vector SVG Code 128B barcode string
 * @param {string} rawText
 * @param {Object} [options]
 * @returns {string} SVG markup
 */
function generateCode128Svg(rawText, options = {}) {
  const cleanText = String(rawText || 'RMSC-2026-0001')
    .replace(/[^\x20-\x7E]/g, '')
    .slice(0, 28) || 'ID-2026-0001';

  const barHeight = options.height || 26;
  const barColor = options.color || '#0f172a';
  const showText = options.showText !== false;

  // Start Code B = 104
  const values = [104];
  let checksum = 104;

  for (let i = 0; i < cleanText.length; i++) {
    const codeVal = cleanText.charCodeAt(i) - 32;
    values.push(codeVal);
    checksum += codeVal * (i + 1);
  }
  values.push(checksum % 103); // Check character
  values.push(106); // Stop pattern

  const quietZone = 6;
  let cursorX = quietZone;
  const rects = [];

  values.forEach((val) => {
    const pattern = CODE128_PATTERNS[val] || CODE128_PATTERNS[0];
    for (let j = 0; j < pattern.length; j++) {
      const width = parseInt(pattern[j], 10);
      if (j % 2 === 0) {
        rects.push(`<rect x="${cursorX}" y="0" width="${width}" height="${barHeight}" fill="${barColor}" />`);
      }
      cursorX += width;
    }
  });

  const totalWidth = cursorX + quietZone;
  const svgHeight = showText ? barHeight + 11 : barHeight;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${svgHeight}" class="${options.className || 'w-full h-auto'}" preserveAspectRatio="none" role="img" aria-label="Barcode ${cleanText}">
    ${rects.join('')}
    ${showText ? `<text x="${totalWidth / 2}" y="${barHeight + 9}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="8.5" font-weight="700" fill="${barColor}" letter-spacing="0.8">${cleanText}</text>` : ''}
  </svg>`;
}

/**
 * Formats Prisma BloodGroup enum values cleanly (e.g., B_POSITIVE -> B+)
 */
function formatBloodGroup(bg) {
  if (!bg) return 'N/A';
  const map = {
    A_POSITIVE: 'A+',
    A_NEGATIVE: 'A-',
    B_POSITIVE: 'B+',
    B_NEGATIVE: 'B-',
    AB_POSITIVE: 'AB+',
    AB_NEGATIVE: 'AB-',
    O_POSITIVE: 'O+',
    O_NEGATIVE: 'O-',
  };
  return map[bg] || String(bg);
}

/**
 * Formats Date cleanly
 */
function formatSimpleDate(dateVal, lang = 'EN') {
  if (!dateVal) return lang === 'BN' ? 'প্রযোজ্য নয়' : 'N/A';
  try {
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleDateString(lang === 'BN' ? 'bn-BD' : 'en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch (e) {
    return String(dateVal);
  }
}

class IdCardService {
  /**
   * Returns templates catalog and color palettes
   */
  getCatalog() {
    return {
      templates: idCardConfigRepository.getTemplates(),
      palettes: idCardConfigRepository.getBrandPalettes(),
    };
  }

  /**
   * Builds normalized card subject object for either Student or Staff
   */
  async buildCardSubject(entity, entityType = 'STUDENT', tenant, config, req = null) {
    const lang = config.cardLanguage === 'EN' ? 'EN' : 'BN';

    if (entityType === 'STAFF') {
      const idCode = entity.employeeId || entity.id;
      const verifyToken = entity.verifyToken || `VRF-${idCode}`;
      const verifyUrl = qrService.buildVerificationUrl('staff', verifyToken, null, req, tenant);
      const qrCodeDataURI = await qrService.generateDataURL(verifyUrl, {
        size: 180,
        color: '#0f172a',
        margin: 1,
      });

      const validPhoto = hasCustomPhoto(entity)
        ? entity.photoUrl || entity.avatarUrl || entity.photo_url
        : null;

      return {
        id: entity.id,
        entityType: 'STAFF',
        roleTagEn: entity.category === 'TEACHING' ? 'TEACHER' : 'STAFF',
        roleTagBn: entity.category === 'TEACHING' ? 'শিক্ষক' : 'কর্মকর্তা / স্টাফ',
        cardHeadingEn: entity.category === 'TEACHING' ? 'TEACHER ID CARD' : 'STAFF ID CARD',
        cardHeadingBn: entity.category === 'TEACHING' ? 'শিক্ষক পরিচয়পত্র' : 'স্টাফ পরিচয়পত্র',
        idCode,
        rollNumber: idCode,
        fullName: entity.fullName || 'Staff Member',
        fullNameBn: entity.fullNameBn || entity.fullName || 'শিক্ষক / কর্মচারী',
        displayName: lang === 'BN' ? entity.fullNameBn || entity.fullName : entity.fullName,
        classOrDept: entity.designation || (entity.category === 'TEACHING' ? 'Faculty' : 'Administration'),
        classOrDeptBn: entity.designationBn || entity.designation || 'শিক্ষক / কর্মকর্তা',
        sectionOrShift: entity.department || (entity.category === 'TEACHING' ? 'Academic' : 'Admin'),
        fatherName: entity.fatherName || 'N/A',
        motherName: entity.motherName || 'N/A',
        dob: formatSimpleDate(entity.dateOfBirth, lang),
        bloodGroup: formatBloodGroup(entity.bloodGroup),
        phone: entity.phone || entity.emergencyPhone || tenant?.phone || '01700-000000',
        address: entity.presentAddress || entity.address || tenant?.addressLine1 || 'Dhaka, Bangladesh',
        validityDate: config.validityDate || '31 Dec 2026',
        issueDate: formatSimpleDate(entity.joiningDate || config.issueDate || new Date(), lang),
        gender: String(entity.gender || 'MALE').toUpperCase(),
        hasPhoto: Boolean(validPhoto),
        photoUrl: validPhoto,
        verifyUrl,
        qrCodeDataURI,
        barcodeSvg: generateCode128Svg(idCode, { height: 24, showText: true }),
      };
    }

    // Default: STUDENT
    const activeEnrollment = entity.enrollments && entity.enrollments[0];
    const guardian = entity.guardians && entity.guardians[0];
    const guardianObj = guardian?.guardian || guardian;

    const idCode = entity.studentIdCode || entity.id;
    const qrResult = await qrService.generateStudentIdCardQR(
      {
        id: entity.id,
        studentIdCode: idCode,
        fullName: entity.user?.fullName || entity.fullName,
      },
      tenant,
      req
    );

    const validPhoto = hasCustomPhoto(entity)
      ? entity.photoUrl ||
        entity.avatarUrl ||
        entity.photo_url ||
        entity.user?.avatarUrl ||
        entity.user?.photoUrl
      : null;

    const classNameEn =
      activeEnrollment?.academicClass?.name || activeEnrollment?.className || entity.className || 'Class 10';
    const classNameBn =
      activeEnrollment?.academicClass?.nameBn || activeEnrollment?.classNameBn || entity.classNameBn || classNameEn;
    const sectionName =
      activeEnrollment?.section?.name || activeEnrollment?.sectionName || entity.sectionName || 'Section A';
    const rollNum = activeEnrollment?.rollNumber || entity.rollNumber || 1;

    return {
      id: entity.id,
      entityType: 'STUDENT',
      roleTagEn: 'STUDENT',
      roleTagBn: 'শিক্ষার্থী',
      cardHeadingEn: 'STUDENT ID CARD',
      cardHeadingBn: 'শিক্ষার্থী পরিচয়পত্র',
      idCode,
      rollNumber: rollNum,
      fullName: entity.user?.fullName || entity.fullName || 'Student',
      fullNameBn: entity.user?.fullNameBn || entity.fullNameBn || entity.user?.fullName || entity.fullName || 'শিক্ষার্থী',
      displayName:
        lang === 'BN'
          ? entity.user?.fullNameBn || entity.fullNameBn || entity.user?.fullName || entity.fullName
          : entity.user?.fullName || entity.fullName,
      classOrDept: classNameEn,
      classOrDeptBn: classNameBn,
      sectionOrShift: `${sectionName} (Roll: ${rollNum})`,
      fatherName: guardianObj?.fatherName || entity.fatherName || 'Guardian',
      motherName: guardianObj?.motherName || entity.motherName || 'N/A',
      dob: formatSimpleDate(entity.dateOfBirth, lang),
      bloodGroup: formatBloodGroup(entity.bloodGroup),
      phone:
        entity.emergencyPhone ||
        guardianObj?.fatherPhone ||
        entity.user?.phone ||
        tenant?.phone ||
        '01700-000000',
      address:
        entity.presentAddress ||
        entity.permanentAddress ||
        tenant?.addressLine1 ||
        'Dhanmondi, Dhaka',
      validityDate: config.validityDate || '31 Dec 2026',
      issueDate: config.issueDate || '01 Jan 2026',
      gender: String(entity.gender || entity.user?.gender || 'MALE').toUpperCase(),
      hasPhoto: Boolean(validPhoto),
      photoUrl: validPhoto,
      verifyUrl: qrResult.verifyUrl,
      qrCodeDataURI: qrResult.qrCodeDataURI,
      barcodeSvg: generateCode128Svg(idCode, { height: 24, showText: true }),
    };
  }

  /**
   * Builds normalized tenant brand context for rendering
   */
  buildTenantContext(tenant, config) {
    return {
      id: tenant.id,
      name: tenant.name,
      nameBn: tenant.nameBn || tenant.name,
      code: tenant.code || 'EMS',
      instituteType: tenant.instituteType || 'SCHOOL',
      logoUrl: config.instituteLogoUrl || tenant.logoUrl || '',
      phone: tenant.phone || '01700-000000',
      email: tenant.email || 'info@rizexems.com',
      website: config.instituteWebsite || tenant.website || `${tenant.subdomain || 'school'}.rizexems.com`,
      address: tenant.addressLine1 || tenant.address || 'Dhaka, Bangladesh',
      eiinNumber: tenant.eiinNumber || '132450',
    };
  }

  /**
   * Fetches Studio Console initial data (config, templates, palettes, classes, sample student/staff)
   */
  async getStudioContext(tenant, overrides = {}, req = null) {
    let config = await idCardConfigRepository.getConfig(tenant.id, tenant);
    if (overrides && Object.keys(overrides).length > 0) {
      config = idCardConfigRepository.buildMergedPayload(config, overrides);
      config = { ...config, tenantId: tenant.id };
    }

    const { students } = await studentRepository.findStudents(tenant.id, { limit: 10 });
    const firstStudent =
      students && students[0]
        ? await studentRepository.findByIdWithDetails(tenant.id, students[0].id)
        : null;

    const fallbackStudent = {
      id: 'preview-stu-01',
      studentIdCode: `${tenant.code || 'RMSC'}-2026-0001`,
      gender: 'MALE',
      bloodGroup: 'B_POSITIVE',
      dateOfBirth: new Date('2011-04-12'),
      emergencyPhone: '01819-000001',
      presentAddress: 'House 14, Road 5, Dhanmondi, Dhaka',
      user: {
        fullName: 'Tahmidur Rahman',
        fullNameBn: 'তাহমিদুর রহমান',
        gender: 'MALE',
        avatarUrl: null,
      },
      enrollments: [
        {
          rollNumber: 1,
          academicClass: { name: 'Class 10', nameBn: 'দশম শ্রেণি' },
          section: { name: 'Padma (A)' },
        },
      ],
      guardians: [
        {
          fatherName: 'Mahbubur Rahman',
          motherName: 'Farhana Begum',
          fatherPhone: '01819-000001',
        },
      ],
    };

    const staffList = await hrRepository.listStaff(tenant.id, { status: 'ACTIVE' });
    const firstStaff = staffList && staffList[0] ? staffList[0] : {
      id: 'preview-stf-01',
      employeeId: `${tenant.code || 'RMSC'}-TCH-001`,
      fullName: 'Prof. Mahmudul Hasan',
      fullNameBn: 'অধ্যাপক মাহমুদুল হাসান',
      designation: 'Senior Lecturer',
      designationBn: 'সিনিয়র প্রভাষক',
      category: 'TEACHING',
      department: 'Science',
      gender: 'MALE',
      bloodGroup: 'O_POSITIVE',
      phone: '01711-223344',
      presentAddress: 'Mirpur, Dhaka',
      joiningDate: new Date('2022-01-15'),
      photoUrl: null,
    };

    const classes = await academicRepository.getClasses(tenant.id, tenant.instituteType);

    const previewEntityType = overrides.previewEntityType === 'STAFF' ? 'STAFF' : 'STUDENT';
    const selectedStudentId = overrides.previewPersonId;
    let targetStudent = firstStudent || fallbackStudent;
    if (selectedStudentId && previewEntityType === 'STUDENT') {
      const found = await studentRepository.findByIdWithDetails(tenant.id, selectedStudentId);
      if (found) targetStudent = found;
    }

    let targetStaff = firstStaff;
    if (selectedStudentId && previewEntityType === 'STAFF') {
      const foundStaff = await hrRepository.findById(tenant.id, selectedStudentId);
      if (foundStaff) targetStaff = foundStaff;
    }

    const previewSubject =
      previewEntityType === 'STAFF'
        ? await this.buildCardSubject(targetStaff, 'STAFF', tenant, config, req)
        : await this.buildCardSubject(targetStudent, 'STUDENT', tenant, config, req);

    const tenantCtx = this.buildTenantContext(tenant, config);

    return {
      config,
      tenantCtx,
      previewSubject,
      studentsList: students || [],
      staffList: staffList || [],
      classes: classes || [],
      ...this.getCatalog(),
    };
  }

  /**
   * Fetches single Student or Staff card render payload
   */
  async getSingleCardPayload(tenant, entityType, entityId, queryOverrides = {}, req = null) {
    let config = await idCardConfigRepository.getConfig(tenant.id, tenant);
    if (queryOverrides && Object.keys(queryOverrides).length > 0) {
      config = {
        ...config,
        ...idCardConfigRepository.buildMergedPayload(config, queryOverrides),
      };
    }

    let entity = null;
    if (entityType === 'STAFF') {
      entity = await hrRepository.findById(tenant.id, entityId);
      if (!entity) throw new Error('Staff member not found');
    } else {
      entity = await studentRepository.findByIdWithDetails(tenant.id, entityId);
      if (!entity) throw new Error('Student not found');
    }

    const card = await this.buildCardSubject(entity, entityType, tenant, config, req);
    const tenantCtx = this.buildTenantContext(tenant, config);

    return { config, tenantCtx, card };
  }

  /**
   * Fetches Bulk Print batch of Students or Staff filtered by Class / Section / Category
   */
  async getBulkPrintPayload(tenant, filters = {}, req = null) {
    let config = await idCardConfigRepository.getConfig(tenant.id, tenant);
    if (filters.templateOverride) {
      config = {
        ...config,
        ...idCardConfigRepository.buildMergedPayload(config, {
          selectedTemplate: filters.templateOverride,
        }),
      };
    }

    const entityType = filters.entityType === 'STAFF' ? 'STAFF' : 'STUDENT';
    const tenantCtx = this.buildTenantContext(tenant, config);

    let rawEntities = [];

    if (entityType === 'STAFF') {
      rawEntities = await hrRepository.listStaff(tenant.id, {
        category: filters.category || 'ALL',
        status: filters.status || 'ACTIVE',
        search: filters.search || '',
      });
      if (Array.isArray(filters.ids) && filters.ids.length > 0) {
        rawEntities = rawEntities.filter((s) => filters.ids.includes(s.id));
      }
    } else {
      const { students } = await studentRepository.findStudents(tenant.id, {
        classId: filters.classId || undefined,
        sectionId: filters.sectionId || undefined,
        search: filters.search || undefined,
        limit: 200,
        page: 1,
      });

      // Ensure enrollment/class/section filters also apply robustly for memory students
      let list = students || [];
      if (filters.classId) {
        list = list.filter((s) => {
          const enr = s.enrollments && s.enrollments[0];
          return enr && (enr.academicClassId === filters.classId || enr.classId === filters.classId || enr.academicClass?.id === filters.classId);
        });
      }
      if (filters.sectionId) {
        list = list.filter((s) => {
          const enr = s.enrollments && s.enrollments[0];
          return enr && (enr.sectionId === filters.sectionId || enr.section?.id === filters.sectionId);
        });
      }
      if (Array.isArray(filters.ids) && filters.ids.length > 0) {
        list = list.filter((s) => filters.ids.includes(s.id));
      }

      rawEntities = await Promise.all(
        list.map((s) => studentRepository.findByIdWithDetails(tenant.id, s.id).catch(() => s))
      );
      rawEntities = rawEntities.filter(Boolean);
    }

    const cards = await Promise.all(
      rawEntities.map((entity) => this.buildCardSubject(entity, entityType, tenant, config, req))
    );

    const classes = await academicRepository.getClasses(tenant.id, tenant.instituteType);

    return {
      config,
      tenantCtx,
      cards,
      entityType,
      filters,
      classes: classes || [],
      totalCount: cards.length,
    };
  }
}

export default new IdCardService();
module.exports.generateCode128Svg = generateCode128Svg;
module.exports.formatBloodGroup = formatBloodGroup;
