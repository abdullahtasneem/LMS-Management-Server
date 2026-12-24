/**
 * Tenant Repository
 * Handles tenant lookups by subdomain, custom domain, and mock fallbacks for bootstrap demo.
 */

const { prisma } = require('../config/database');
const { INSTITUTE_TYPES, SUBSCRIPTION_STATUSES } = require('../config/constants');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Production-ready mock seed institutions for seamless demonstration across all institution types
const SEED_TENANTS = [
  {
    id: 'ten-school-001',
    name: 'RizeX Model School & College (NCTB)',
    nameBn: 'রাইজএক্স মডেল স্কুল অ্যান্ড কলেজ',
    subdomain: 'school',
    customDomain: null,
    code: 'RMSC',
    instituteType: INSTITUTE_TYPES.KINDERGARTEN_HIGH_SCHOOL,
    email: 'info@rizexschool.edu.bd',
    phone: '+880 1711-000001',
    eiinNumber: '134521',
    affiliationBoard: 'Dhaka Education Board',
    primaryColor: '#4f46e5', // Indigo
    secondaryColor: '#0f172a',
    addressLine1: 'House 42, Road 11, Dhanmondi',
    thanaUpazila: 'Dhanmondi',
    district: 'Dhaka',
    division: 'Dhaka',
    subscriptionStatus: SUBSCRIPTION_STATUSES.ACTIVE,
    billingModel: 'FIXED_MONTHLY',
    maxStudentsLimit: 1000,
    fixedMonthlyRate: 5000,
    perStudentRate: 25,
    rentAmount: 5000,
    monthlyFee: 5000,
    billingCycle: 'MONTHLY',
    subscriptionStartDate: new Date('2026-01-01'),
    subscriptionExpiryDate: new Date('2028-12-31'),
    subscriptionEndsAt: new Date('2028-12-31'),
    isTypeLocked: true,
    gracePeriodDays: 7,
    localeDefault: 'bn',
    plan: {
      name: 'Standard School Pro',
      price: 5000,
      features: {
        MODULE_ATTENDANCE: true,
        MODULE_FEES_COLLECTION: true,
        MODULE_EXAMINATION_RESULTS: true,
        MODULE_SMS_GATEWAY: true,
        MODULE_LIBRARY: true,
      },
    },
    featureOverrides: [],
  },
  {
    id: 'ten-college-002',
    name: 'RizeX Imperial College (HSC Science/Commerce/Arts)',
    nameBn: 'রাইজএক্স ইম্পেরিয়াল কলেজ',
    subdomain: 'college',
    customDomain: null,
    code: 'RIC',
    instituteType: INSTITUTE_TYPES.COLLEGE,
    email: 'admissions@rizexcollege.edu.bd',
    phone: '+880 1711-000002',
    eiinNumber: '108932',
    collegeCode: '6401',
    affiliationBoard: 'Dhaka Education Board',
    primaryColor: '#2563eb', // Blue
    secondaryColor: '#1e293b',
    addressLine1: 'Plot 15, Sector 4, Uttara',
    thanaUpazila: 'Uttara',
    district: 'Dhaka',
    division: 'Dhaka',
    subscriptionStatus: SUBSCRIPTION_STATUSES.ACTIVE,
    billingModel: 'FIXED_MONTHLY',
    maxStudentsLimit: 500,
    fixedMonthlyRate: 12000,
    perStudentRate: 35,
    rentAmount: 12000,
    monthlyFee: 12000,
    billingCycle: 'MONTHLY',
    subscriptionStartDate: new Date('2026-01-01'),
    subscriptionExpiryDate: new Date('2028-12-31'),
    subscriptionEndsAt: new Date('2028-12-31'),
    isTypeLocked: true,
    gracePeriodDays: 7,
    localeDefault: 'bn',
    plan: {
      name: 'College Enterprise',
      price: 12000,
      features: {
        MODULE_COLLEGE_GROUPS: true,
        MODULE_ATTENDANCE: true,
        MODULE_FEES_COLLECTION: true,
        MODULE_EXAMINATION_RESULTS: true,
        MODULE_SMS_GATEWAY: true,
        MODULE_HOSTEL_MANAGEMENT: true,
        MODULE_TRANSPORT: true,
      },
    },
    featureOverrides: [],
  },
  {
    id: 'ten-alia-003',
    name: 'Al-Hasan Kamil Alia Madrasa (BMEB)',
    nameBn: 'আল-হাসান কামিল আলিয়া মাদ্রাসা',
    subdomain: 'aliamadrasa',
    customDomain: null,
    code: 'AHAM',
    instituteType: INSTITUTE_TYPES.ALIA_MADRASA,
    email: 'principal@aliamadrasa.edu.bd',
    phone: '+880 1711-000003',
    eiinNumber: '124119',
    madrasaCode: 'MAD-2041',
    affiliationBoard: 'Bangladesh Madrasa Education Board',
    primaryColor: '#0d9488', // Teal
    secondaryColor: '#134e4a',
    addressLine1: 'Bakshibazar Madrasa Road',
    thanaUpazila: 'Lalbagh',
    district: 'Dhaka',
    division: 'Dhaka',
    subscriptionStatus: SUBSCRIPTION_STATUSES.ACTIVE,
    billingModel: 'PER_STUDENT',
    maxStudentsLimit: 180,
    fixedMonthlyRate: 4500,
    perStudentRate: 25,
    rentAmount: 4500, // 180 * 25 = 4500
    monthlyFee: 4500,
    billingCycle: 'MONTHLY',
    subscriptionStartDate: new Date('2026-01-01'),
    subscriptionExpiryDate: new Date('2028-12-31'),
    subscriptionEndsAt: new Date('2028-12-31'),
    isTypeLocked: true,
    gracePeriodDays: 7,
    localeDefault: 'bn',
    plan: {
      name: 'Madrasa Pro',
      price: 4500,
      features: {
        MODULE_ALIA_MADRASA: true,
        MODULE_HIFZ_DAILY_TRACKER: true,
        MODULE_ATTENDANCE: true,
        MODULE_FEES_COLLECTION: true,
        MODULE_EXAMINATION_RESULTS: true,
        MODULE_SMS_GATEWAY: true,
      },
    },
    featureOverrides: [],
  },
  {
    id: 'ten-qawmi-004',
    name: 'Jamia Islamia Darul Uloom Qawmi Madrasa',
    nameBn: 'جامعة إسلامية دار العلوم কওমি মাদ্রাসা',
    subdomain: 'qawmi',
    customDomain: null,
    code: 'JIDU',
    instituteType: INSTITUTE_TYPES.QAWMI_MADRASA,
    email: 'muhtamim@darululoom.edu.bd',
    phone: '+880 1711-000004',
    madrasaCode: 'BEFAQ-8812',
    affiliationBoard: 'Befaqul Madarisil Arabia Bangladesh',
    primaryColor: '#d97706', // Amber
    secondaryColor: '#451a03',
    addressLine1: 'Madrasa Compound, Signboard',
    thanaUpazila: 'Siddhirganj',
    district: 'Narayanganj',
    division: 'Dhaka',
    subscriptionStatus: SUBSCRIPTION_STATUSES.ACTIVE,
    billingModel: 'PER_STUDENT',
    maxStudentsLimit: 175,
    fixedMonthlyRate: 3500,
    perStudentRate: 20,
    rentAmount: 3500, // 175 * 20 = 3500
    monthlyFee: 3500,
    billingCycle: 'MONTHLY',
    subscriptionStartDate: new Date('2026-01-01'),
    subscriptionExpiryDate: new Date('2028-12-31'),
    subscriptionEndsAt: new Date('2028-12-31'),
    isTypeLocked: true,
    gracePeriodDays: 7,
    localeDefault: 'bn',
    plan: {
      name: 'Qawmi Darul Uloom Plan',
      price: 3500,
      features: {
        MODULE_QAWMI_MARHALA: true,
        MODULE_HIFZ_DAILY_TRACKER: true,
        MODULE_HOSTEL_MANAGEMENT: true,
        MODULE_FEES_COLLECTION: true,
        MODULE_EXAMINATION_RESULTS: true,
      },
    },
    featureOverrides: [],
  },
  {
    id: 'ten-university-005',
    name: 'RizeX International University (OBE UGC)',
    nameBn: 'রাইজএক্স ইন্টারন্যাশনাল ইউনিভার্সিটি',
    subdomain: 'university',
    customDomain: null,
    code: 'RIU',
    instituteType: INSTITUTE_TYPES.UNIVERSITY,
    email: 'registrar@rizex.edu.bd',
    phone: '+880 1711-000005',
    universityCode: 'UGC-9912',
    affiliationBoard: 'University Grants Commission (UGC)',
    primaryColor: '#7c3aed', // Purple
    secondaryColor: '#2e1065',
    addressLine1: 'University Campus, Pragati Sarani',
    thanaUpazila: 'Badda',
    district: 'Dhaka',
    division: 'Dhaka',
    subscriptionStatus: SUBSCRIPTION_STATUSES.ACTIVE,
    billingModel: 'FIXED_MONTHLY',
    maxStudentsLimit: 0, // Unlimited
    fixedMonthlyRate: 25000,
    perStudentRate: 50,
    rentAmount: 25000,
    monthlyFee: 25000,
    billingCycle: 'MONTHLY',
    subscriptionStartDate: new Date('2026-01-01'),
    subscriptionExpiryDate: new Date('2028-12-31'),
    subscriptionEndsAt: new Date('2028-12-31'),
    isTypeLocked: true,
    gracePeriodDays: 7,
    localeDefault: 'bn',
    plan: {
      name: 'University Cloud Enterprise',
      price: 25000,
      features: {
        MODULE_UNIVERSITY_SEMESTER: true,
        MODULE_CREDIT_HOURS: true,
        MODULE_ATTENDANCE: true,
        MODULE_FEES_COLLECTION: true,
        MODULE_EXAMINATION_RESULTS: true,
        MODULE_SMS_GATEWAY: true,
        MODULE_LIBRARY: true,
        MODULE_STAFF_PAYROLL: true,
        MODULE_LMS: true,
      },
    },
    featureOverrides: [],
  },
  {
    id: 'ten-expired-006',
    name: 'RizeX Demo Academy (Expired Rental)',
    nameBn: 'রাইজএক্স ডেমো একাডেমি (মেয়াদোত্তীর্ণ)',
    subdomain: 'expired-demo',
    customDomain: null,
    code: 'RDAX',
    instituteType: INSTITUTE_TYPES.SCHOOL,
    email: 'admin@expired-demo.edu.bd',
    phone: '+880 1711-000099',
    eiinNumber: '199999',
    affiliationBoard: 'Dhaka Education Board',
    primaryColor: '#ef4444', // Red
    secondaryColor: '#450a0a',
    addressLine1: 'Road 5, Block B, Mirpur',
    thanaUpazila: 'Mirpur',
    district: 'Dhaka',
    division: 'Dhaka',
    subscriptionStatus: SUBSCRIPTION_STATUSES.EXPIRED,
    billingModel: 'FIXED_MONTHLY',
    maxStudentsLimit: 50,
    fixedMonthlyRate: 3000,
    perStudentRate: 20,
    rentAmount: 3000,
    monthlyFee: 3000,
    billingCycle: 'MONTHLY',
    subscriptionStartDate: new Date('2024-01-01'),
    subscriptionExpiryDate: new Date('2025-01-01'), // Expired
    subscriptionEndsAt: new Date('2025-01-01'),
    isTypeLocked: true,
    gracePeriodDays: 7,
    localeDefault: 'bn',
    plan: {
      name: 'Standard School Pro',
      price: 3000,
      features: {
        MODULE_ATTENDANCE: true,
        MODULE_FEES_COLLECTION: true,
      },
    },
    featureOverrides: [],
  },
];

class TenantRepository {
  constructor() {
    this.tenants = SEED_TENANTS;
  }

  /**
   * Create and register a new tenant (for onboarding registration)
   * @param {Object} data
   */
  async createTenant(data) {
    const tenantId = data.id || `ten-${Date.now().toString().slice(-6)}`;
    const tenantCode = data.code || (data.subdomain ? data.subdomain.toUpperCase().slice(0, 4) : 'SCHL');
    const newTenant = {
      id: tenantId,
      name: data.name,
      nameBn: data.nameBn || data.name,
      subdomain: (data.subdomain || '').toLowerCase().trim(),
      customDomain: data.customDomain || null,
      code: tenantCode,
      instituteType: data.instituteType || INSTITUTE_TYPES.KINDERGARTEN_HIGH_SCHOOL,
      email: data.email || '',
      phone: data.phone || '',
      eiinNumber: data.eiinNumber || '',
      affiliationBoard: data.affiliationBoard || 'Dhaka Education Board',
      primaryColor: data.primaryColor || '#4f46e5',
      secondaryColor: data.secondaryColor || '#0f172a',
      addressLine1: data.addressLine1 || '',
      thanaUpazila: data.thanaUpazila || '',
      district: data.district || 'Dhaka',
      division: data.division || 'Dhaka',
      subscriptionStatus: data.subscriptionStatus || SUBSCRIPTION_STATUSES.TRIAL,
      subscriptionStartDate: data.subscriptionStartDate ? new Date(data.subscriptionStartDate) : new Date(),
      subscriptionEndsAt: data.subscriptionExpiryDate ? new Date(data.subscriptionExpiryDate) : (data.subscriptionEndsAt ? new Date(data.subscriptionEndsAt) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
      subscriptionExpiryDate: data.subscriptionExpiryDate ? new Date(data.subscriptionExpiryDate) : (data.subscriptionEndsAt ? new Date(data.subscriptionEndsAt) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
      billingCycle: data.billingCycle || 'MONTHLY',
      billingModel: data.billingModel || 'FIXED_MONTHLY',
      maxStudentsLimit: data.maxStudentsLimit !== undefined ? Number(data.maxStudentsLimit) : 0,
      fixedMonthlyRate: Number(data.fixedMonthlyRate || data.rentAmount || 5000),
      perStudentRate: Number(data.perStudentRate || 25),
      rentAmount: data.billingModel === 'PER_STUDENT'
        ? (Number(data.maxStudentsLimit || 0) * Number(data.perStudentRate || 25))
        : Number(data.rentAmount || data.fixedMonthlyRate || 5000),
      monthlyFee: data.billingModel === 'PER_STUDENT'
        ? (Number(data.maxStudentsLimit || 0) * Number(data.perStudentRate || 25))
        : Number(data.rentAmount || data.fixedMonthlyRate || 5000),
      isTypeLocked: data.isTypeLocked !== undefined ? Boolean(data.isTypeLocked) : true,
      gracePeriodDays: Number(data.gracePeriodDays || 7),
      localeDefault: data.localeDefault || 'bn',
      plan: data.plan || {
        name: 'Standard School Pro',
        features: {
          MODULE_ATTENDANCE: true,
          MODULE_FEES_COLLECTION: true,
          MODULE_EXAMINATION_RESULTS: true,
          MODULE_SMS_GATEWAY: true,
          MODULE_LIBRARY: true,
        },
      },
      featureOverrides: [],
      createdAt: data.createdAt || new Date(),
    };

    try {
      if (prisma && prisma.tenant) {
        const created = await prisma.tenant.create({
          data: {
            ...newTenant,
          },
        });
        if (created) {
          SEED_TENANTS.unshift(created);
          return created;
        }
      }
    } catch (err) {
      logger.debug('DB create tenant error / fallback:', err.message);
    }

    SEED_TENANTS.unshift(newTenant);
    return newTenant;
  }

  /**
   * Find tenant by subdomain with DB lookup & mock fallback
   * @param {string} subdomain
   */
  async findBySubdomain(subdomain) {
    if (!subdomain) return null;
    const cleanSub = subdomain.toLowerCase().trim();

    try {
      if (prisma && prisma.tenant) {
        const tenant = await prisma.tenant.findUnique({
          where: { subdomain: cleanSub },
          include: {
            plan: true,
            featureOverrides: true,
          },
        });
        if (tenant) return tenant;
      }
    } catch (err) {
      logger.debug('Database query bypassed, checking seed registry:', err.message);
    }

    // Fallback to in-memory seed catalog for instant zero-dependency testing
    return SEED_TENANTS.find(t =>
      t.subdomain === cleanSub ||
      t.code?.toLowerCase() === cleanSub ||
      (cleanSub === 'alia' && t.subdomain === 'aliamadrasa')
    ) || null;
  }

  /**
   * Find tenant by registered custom domain
   * @param {string} customDomain
   */
  async findByCustomDomain(customDomain) {
    if (!customDomain) return null;
    const cleanDomain = customDomain.toLowerCase().trim();

    try {
      if (prisma && prisma.tenant) {
        const tenant = await prisma.tenant.findUnique({
          where: { customDomain: cleanDomain },
          include: {
            plan: true,
            featureOverrides: true,
          },
        });
        if (tenant) return tenant;
      }
    } catch (err) {
      logger.debug('DB custom domain lookup:', err.message);
    }

    return SEED_TENANTS.find(t => t.customDomain === cleanDomain) || null;
  }

  /**
   * Find tenant by primary ID
   * @param {string} id
   */
  async findById(id) {
    try {
      if (prisma && prisma.tenant) {
        const tenant = await prisma.tenant.findUnique({
          where: { id },
          include: {
            plan: true,
            featureOverrides: true,
          },
        });
        if (tenant) return tenant;
      }
    } catch (err) {
      logger.debug('DB tenant by id lookup:', err.message);
    }

    return SEED_TENANTS.find(t => t.id === id) || null;
  }

  /**
   * List all registered tenants (for Super Admin dashboard)
   */
  async listAll() {
    try {
      if (prisma && prisma.tenant) {
        const tenants = await prisma.tenant.findMany({
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
        });
        if (tenants.length > 0) return tenants;
      }
    } catch (err) {
      logger.debug('DB listAll fallback:', err.message);
    }

    return SEED_TENANTS;
  }

  async findAllTenants() {
    return this.listAll();
  }

  /**
   * Search, filter, and paginate tenants with linked Institute Admin details
   * @param {Object} filters { q, search, type, status }
   * @param {Object} pagination { page, limit }
   */
  async searchTenants(filters = {}, pagination = {}) {
    const allTenants = await this.listAll();
    const _userRepository_mod = require('./user.repository');

    const userRepository = _userRepository_mod?.default || _userRepository_mod;
    const _studentRepository_mod = require('./student.repository');

    const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;

    // Enrich tenants with admin user details & student quota usage (Step 27)
    const enriched = await Promise.all(
      allTenants.map(async (t) => {
        let admin = await userRepository.findAdminByTenantId(t.id);
        if (!admin) {
          admin = {
            id: `usr-admin-${t.subdomain}`,
            fullName: `${t.name} Admin`,
            fullNameBn: `${t.nameBn || t.name} অ্যাডমিন`,
            username: `admin_${t.subdomain}`,
            email: t.email || `admin@${t.subdomain}.edu.bd`,
            phone: t.phone || '',
            role: 'INSTITUTE_ADMIN',
          };
        }

        const activeStudentCount = await studentRepository.countActiveStudents(t.id);
        const maxStudentsLimit = Number(t.maxStudentsLimit !== undefined ? t.maxStudentsLimit : 0);
        const billingModel = t.billingModel || 'FIXED_MONTHLY';
        const fixedMonthlyRate = Number(t.fixedMonthlyRate !== undefined ? t.fixedMonthlyRate : (t.rentAmount || t.monthlyFee || 5000));
        const perStudentRate = Number(t.perStudentRate !== undefined ? t.perStudentRate : 25);
        const studentUsagePercentage = maxStudentsLimit > 0
          ? Math.min(100, Math.round((activeStudentCount / maxStudentsLimit) * 100))
          : 0;

        return {
          ...t,
          adminUser: admin,
          activeStudentCount,
          maxStudentsLimit,
          billingModel,
          fixedMonthlyRate,
          perStudentRate,
          studentUsagePercentage,
        };
      })
    );

    // Apply search filter
    const query = String(filters.q || filters.search || '').trim().toLowerCase();
    const typeFilter = String(filters.type || filters.instituteType || 'ALL').trim().toUpperCase();
    const statusFilter = String(filters.status || filters.subscriptionStatus || 'ALL').trim().toUpperCase();

    let filtered = enriched.filter((t) => {
      // 1. Text Search matching name, subdomain, code, or admin name/email/phone/username
      if (query) {
        const matchesName = t.name?.toLowerCase().includes(query) || t.nameBn?.toLowerCase().includes(query);
        const matchesSubdomain = t.subdomain?.toLowerCase().includes(query);
        const matchesCode = t.code?.toLowerCase().includes(query);
        const matchesTenantEmail = t.email?.toLowerCase().includes(query);
        const matchesTenantPhone = t.phone?.includes(query);
        const matchesAdminName = t.adminUser?.fullName?.toLowerCase().includes(query) || t.adminUser?.fullNameBn?.toLowerCase().includes(query);
        const matchesAdminEmail = t.adminUser?.email?.toLowerCase().includes(query);
        const matchesAdminUsername = t.adminUser?.username?.toLowerCase().includes(query);
        const matchesAdminPhone = t.adminUser?.phone?.includes(query);

        if (
          !matchesName &&
          !matchesSubdomain &&
          !matchesCode &&
          !matchesTenantEmail &&
          !matchesTenantPhone &&
          !matchesAdminName &&
          !matchesAdminEmail &&
          !matchesAdminUsername &&
          !matchesAdminPhone
        ) {
          return false;
        }
      }

      // 2. Type Filter
      if (typeFilter && typeFilter !== 'ALL') {
        if (typeFilter === 'SCHOOL') {
          if (t.instituteType !== 'SCHOOL' && t.instituteType !== 'KINDERGARTEN_HIGH_SCHOOL') {
            return false;
          }
        } else if (t.instituteType !== typeFilter) {
          return false;
        }
      }

      // 3. Status Filter
      if (statusFilter && statusFilter !== 'ALL') {
        if (t.subscriptionStatus !== statusFilter) {
          return false;
        }
      }

      return true;
    });

    const total = filtered.length;
    const page = Math.max(1, parseInt(pagination.page, 10) || 1);
    const limit = Math.max(1, parseInt(pagination.limit, 10) || 20);
    const totalPages = Math.ceil(total / limit) || 1;
    const startIndex = (page - 1) * limit;
    const paginatedTenants = filtered.slice(startIndex, startIndex + limit);

    return {
      tenants: paginatedTenants,
      total,
      page,
      limit,
      totalPages,
      filters: {
        q: query,
        type: typeFilter,
        status: statusFilter,
      },
    };
  }

  /**
   * Update tenant subscription status (ACTIVE, SUSPENDED, TRIAL, CANCELLED)
   */
  async updateSubscriptionStatus(tenantId, status) {
    const tenant = await this.findById(tenantId);
    if (!tenant) return null;

    tenant.subscriptionStatus = status;
    tenant.updatedAt = new Date();

    if (prisma && prisma.tenant) {
      try {
        await prisma.tenant.update({
          where: { id: tenantId },
          data: { subscriptionStatus: status },
        });
      } catch (err) {
        logger.debug('DB tenant status update fallback:', err.message);
      }
    }

    return tenant;
  }

  /**
   * Update tenant SaaS subscription plan
   */
  async updatePlan(tenantId, planName, planPrice = null) {
    const tenant = await this.findById(tenantId);
    if (!tenant) return null;

    tenant.plan = {
      ...(tenant.plan || {}),
      name: planName,
      price: planPrice || (planName.includes('Enterprise') ? 12000 : planName.includes('Pro') ? 5000 : 3500),
      updatedAt: new Date(),
    };

    return tenant;
  }

  /**
   * Update Tenant Rental Terms, Expiry, Plan, and Locked Type (Super Admin)
   */
  async updateTenantRentalTerms(tenantId, terms = {}) {
    const tenant = await this.findById(tenantId);
    if (!tenant) return null;

    if (terms.billingModel) tenant.billingModel = terms.billingModel;
    if (terms.maxStudentsLimit !== undefined) tenant.maxStudentsLimit = Number(terms.maxStudentsLimit);
    if (terms.fixedMonthlyRate !== undefined) tenant.fixedMonthlyRate = Number(terms.fixedMonthlyRate);
    if (terms.perStudentRate !== undefined) tenant.perStudentRate = Number(terms.perStudentRate);

    // Calculate effective rent based on billing model (Step 27)
    if (tenant.billingModel === 'PER_STUDENT') {
      const studentLimit = Number(tenant.maxStudentsLimit || 0);
      const studentRate = Number(tenant.perStudentRate || 0);
      tenant.rentAmount = studentLimit * studentRate;
      tenant.monthlyFee = tenant.rentAmount;
    } else if (terms.rentAmount !== undefined || terms.fixedMonthlyRate !== undefined) {
      tenant.rentAmount = Number(terms.rentAmount !== undefined ? terms.rentAmount : terms.fixedMonthlyRate);
      tenant.monthlyFee = tenant.rentAmount;
    }

    if (terms.billingCycle) tenant.billingCycle = terms.billingCycle;
    if (terms.subscriptionStartDate) tenant.subscriptionStartDate = new Date(terms.subscriptionStartDate);
    if (terms.subscriptionExpiryDate) {
      tenant.subscriptionExpiryDate = new Date(terms.subscriptionExpiryDate);
      tenant.subscriptionEndsAt = new Date(terms.subscriptionExpiryDate);
    }
    if (terms.subscriptionStatus) tenant.subscriptionStatus = terms.subscriptionStatus;
    if (terms.instituteType) tenant.instituteType = terms.instituteType;
    if (terms.planName) {
      tenant.plan = {
        ...(tenant.plan || {}),
        name: terms.planName,
        price: tenant.rentAmount !== undefined ? Number(tenant.rentAmount) : (tenant.plan?.price || 5000),
      };
    }
    if (terms.gracePeriodDays !== undefined) tenant.gracePeriodDays = Number(terms.gracePeriodDays);
    tenant.updatedAt = new Date();

    if (prisma && prisma.tenant) {
      try {
        await prisma.tenant.update({
          where: { id: tenantId },
          data: {
            billingModel: tenant.billingModel,
            maxStudentsLimit: tenant.maxStudentsLimit,
            fixedMonthlyRate: tenant.fixedMonthlyRate,
            perStudentRate: tenant.perStudentRate,
            rentAmount: tenant.rentAmount,
            billingCycle: tenant.billingCycle,
            subscriptionStatus: tenant.subscriptionStatus,
            subscriptionExpiryDate: tenant.subscriptionExpiryDate,
            subscriptionEndsAt: tenant.subscriptionEndsAt,
            instituteType: tenant.instituteType,
          },
        });
      } catch (err) {
        logger.debug('DB tenant rental update fallback:', err.message);
      }
    }

    return tenant;
  }

  /**
   * Update or toggle a specific tenant feature flag override
   */
  async updateFeatureOverride(tenantId, featureKey, isEnabled) {
    const tenant = await this.findById(tenantId);
    if (!tenant) return null;

    tenant.featureOverrides = tenant.featureOverrides || [];
    const existingIndex = tenant.featureOverrides.findIndex((f) => f.featureKey === featureKey);

    if (existingIndex >= 0) {
      tenant.featureOverrides[existingIndex].isEnabled = Boolean(isEnabled);
    } else {
      tenant.featureOverrides.push({
        id: `ovr-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        tenantId,
        featureKey,
        isEnabled: Boolean(isEnabled),
      });
    }

    if (featureKey === 'MODULE_PUBLIC_WEBSITE') {
      tenant.cmsEnabled = Boolean(isEnabled);
      if (prisma && prisma.tenant) {
        try {
          await prisma.tenant.update({
            where: { id: tenantId },
            data: { cmsEnabled: Boolean(isEnabled) },
          });
        } catch (err) {
          logger.debug('DB cmsEnabled update fallback:', err.message);
        }
      }
    }

    if (prisma && prisma.tenantFeatureOverride) {
      try {
        await prisma.tenantFeatureOverride.upsert({
          where: { tenantId_featureKey: { tenantId, featureKey } },
          update: { isEnabled: Boolean(isEnabled) },
          create: { tenantId, featureKey, isEnabled: Boolean(isEnabled) },
        });
      } catch (err) {
        logger.debug('DB feature override upsert fallback:', err.message);
      }
    }

    return tenant;
  }

  /**
   * Batch update multiple tenant feature flag overrides
   */
  async batchUpdateFeatures(tenantId, featuresMap = {}) {
    const tenant = await this.findById(tenantId);
    if (!tenant) return null;

    for (const [featureKey, isEnabled] of Object.entries(featuresMap)) {
      await this.updateFeatureOverride(tenantId, featureKey, isEnabled);
    }

    return tenant;
  }

  /**
   * Calculate aggregated platform revenue and SaaS metrics
   */
  async getPlatformRevenueStats() {
    const tenants = await this.listAll();
    const planPrices = {
      'University Cloud Enterprise': 25000,
      'College Enterprise': 12000,
      'Standard School Pro': 5000,
      'Madrasa Pro': 4500,
      'Qawmi Darul Uloom Plan': 3500,
      'Trial': 0,
    };

    let totalMRR = 0;
    const planBreakdown = {
      'Standard School Pro': 0,
      'College Enterprise': 0,
      'Madrasa Pro': 0,
      'Qawmi Darul Uloom Plan': 0,
      'University Cloud Enterprise': 0,
    };
    const planRevenue = {
      'Standard School Pro': 0,
      'College Enterprise': 0,
      'Madrasa Pro': 0,
      'Qawmi Darul Uloom Plan': 0,
      'University Cloud Enterprise': 0,
    };

    for (const t of tenants) {
      const planName = t.plan?.name || 'Standard School Pro';
      let monthlyRate = 0;

      if (t.subscriptionStatus === 'ACTIVE') {
        if (t.billingModel === 'PER_STUDENT') {
          const studentCount = Number(t.maxStudentsLimit || t.currentActiveStudents || 0);
          const perStudent = Number(t.perStudentRate || 0);
          monthlyRate = (studentCount > 0 && perStudent > 0)
            ? (studentCount * perStudent)
            : Number(t.rentAmount || t.monthlyFee || 4000);
        } else {
          monthlyRate = Number(t.fixedMonthlyRate || t.rentAmount || t.monthlyFee || t.plan?.price || planPrices[planName] || 4000);
        }
      }

      totalMRR += monthlyRate;
      planBreakdown[planName] = (planBreakdown[planName] || 0) + 1;
      planRevenue[planName] = (planRevenue[planName] || 0) + monthlyRate;
    }

    const totalARR = totalMRR * 12;

    return {
      totalMRR,
      totalARR,
      planBreakdown,
      planRevenue,
      planPrices,
      currency: 'BDT',
      activeSubscribers: tenants.filter(t => t.subscriptionStatus === 'ACTIVE').length,
      trialSubscribers: tenants.filter(t => t.subscriptionStatus === 'TRIAL').length,
      suspendedSubscribers: tenants.filter(t => t.subscriptionStatus === 'SUSPENDED').length,
      expiredSubscribers: tenants.filter(t => t.subscriptionStatus === 'EXPIRED').length,
      totalSubscribers: tenants.length,
    };
  }
}

export default new TenantRepository();
