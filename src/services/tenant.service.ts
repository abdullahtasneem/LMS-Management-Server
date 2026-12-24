/**
 * Tenant Service
 * Orchestrates business logic for tenant lifecycle, subscription rules, and configuration.
 */

const bcrypt = require('bcryptjs');
const { prisma } = require('../config/database');
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const _userRepository_mod = require('../repositories/user.repository');

const userRepository = _userRepository_mod?.default || _userRepository_mod;
const _staffSyncService_mod = require('./staffSync.service');

const staffSyncService = _staffSyncService_mod?.default || _staffSyncService_mod;
const { resolveTenantFeatures } = require('../config/featureFlags');

class TenantService {
  async getTenantBySubdomain(subdomain) {
    const tenant = await tenantRepository.findBySubdomain(subdomain);
    if (!tenant) return null;

    const planFeatures = tenant.plan?.features || {};
    const features = resolveTenantFeatures(tenant.instituteType, planFeatures, tenant.featureOverrides);

    return {
      ...tenant,
      computedFeatures: features,
    };
  }

  async getAllTenants() {
    return tenantRepository.listAll();
  }

  async getPlatformStats() {
    const tenants = await tenantRepository.listAll();
    const totalTenants = tenants.length;
    const activeTenants = tenants.filter(t => t.subscriptionStatus === 'ACTIVE').length;
    const trialTenants = tenants.filter(t => t.subscriptionStatus === 'TRIAL').length;
    const expiredTenants = tenants.filter(t => t.subscriptionStatus === 'EXPIRED').length;
    const suspendedTenants = tenants.filter(t => t.subscriptionStatus === 'SUSPENDED').length;

    const typeDistribution = tenants.reduce((acc, curr) => {
      acc[curr.instituteType] = (acc[curr.instituteType] || 0) + 1;
      return acc;
    }, {});

    return {
      totalTenants,
      activeTenants,
      trialTenants,
      expiredTenants,
      suspendedTenants,
      typeDistribution,
    };
  }

  /**
   * Super Admin SaaS Tenant Provisioning with Exclusive Type Locking & Primary Admin
   */
  async provisionTenant(data) {
    const {
      name,
      nameBn,
      subdomain,
      code,
      instituteType = 'SCHOOL',
      email,
      phone,
      addressLine1,
      district,
      planName = 'Standard School Pro',
      billingCycle = 'MONTHLY',
      rentAmount,
      subscriptionStartDate,
      subscriptionExpiryDate,
      subscriptionStatus = 'ACTIVE',
      adminFullName,
      adminEmail,
      adminPhone,
      adminPassword,
    } = data;

    const cleanSubdomain = (subdomain || '').toLowerCase().trim();
    if (!cleanSubdomain) throw new Error('Subdomain is required');
    if (!name) throw new Error('Institute name is required');
    if (!adminEmail || !adminPassword) throw new Error('Primary Institute Admin email and password are required');

    // Check duplicate subdomain
    const existing = await tenantRepository.findBySubdomain(cleanSubdomain);
    if (existing) throw new Error(`Subdomain '${cleanSubdomain}' is already registered`);

    const tenantCode = code ? code.toUpperCase().trim() : cleanSubdomain.toUpperCase().slice(0, 4);
    const billingModel = data.billingModel || 'FIXED_MONTHLY';
    const maxStudentsLimit = data.maxStudentsLimit !== undefined ? Number(data.maxStudentsLimit) : 0;
    const fixedMonthlyRate = Number(data.fixedMonthlyRate || rentAmount || (planName.includes('Enterprise') ? 12000 : planName.includes('College') ? 8000 : 5000));
    const perStudentRate = Number(data.perStudentRate || 25);
    const price = billingModel === 'PER_STUDENT'
      ? (maxStudentsLimit * perStudentRate)
      : fixedMonthlyRate;

    // Execute Atomic Transaction when PostgreSQL/Prisma is enabled
    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.$transaction) {
      try {
        const txResult = await prisma.$transaction(async (tx) => {
          const dbTenant = await tx.tenant.create({
            data: {
              name,
              nameBn: nameBn || name,
              subdomain: cleanSubdomain,
              code: tenantCode,
              instituteType,
              email: email || adminEmail,
              phone: phone || adminPhone || '',
              addressLine1: addressLine1 || 'Campus Location',
              district: district || 'Dhaka',
              subscriptionStatus,
              billingCycle,
              billingModel,
              maxStudentsLimit,
              fixedMonthlyRate,
              perStudentRate,
              rentAmount: price,
              subscriptionStartDate: subscriptionStartDate ? new Date(subscriptionStartDate) : new Date(),
              subscriptionExpiryDate: subscriptionExpiryDate
                ? new Date(subscriptionExpiryDate)
                : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
              isTypeLocked: true,
            },
          });

          const passwordHash = await bcrypt.hash(adminPassword, 10);
          const dbAdminUser = await tx.user.create({
            data: {
              tenantId: dbTenant.id,
              username: adminEmail.split('@')[0],
              email: adminEmail,
              phone: adminPhone || phone || '',
              fullName: adminFullName || `${name} Admin`,
              fullNameBn: adminFullName || `${name} Admin`,
              designation: 'Principal / Institute Admin',
              role: 'INSTITUTE_ADMIN',
              passwordHash,
              status: 'ACTIVE',
            },
          });

          const dbAdminStaff = await tx.staffMember.create({
            data: {
              tenantId: dbTenant.id,
              employeeId: `${tenantCode}-ADM-001`,
              category: 'NON_TEACHING',
              fullName: dbAdminUser.fullName,
              fullNameBn: dbAdminUser.fullNameBn || dbAdminUser.fullName,
              designation: 'Principal / Institute Admin',
              designationBn: 'অধ্যক্ষ / প্রতিষ্ঠান প্রধান',
              department: 'Administration',
              gender: 'MALE',
              phone: adminPhone || phone || null,
              email: adminEmail,
              joiningDate: new Date(),
              employmentType: 'PERMANENT',
              status: 'ACTIVE',
              hasSystemAccess: true,
              userId: dbAdminUser.id,
              deviceCode: `DEV-${tenantCode}-ADM-001`,
              verifyToken: `VRF-${tenantCode}-ADM-001-${Math.floor(1000 + Math.random() * 9000)}`,
              basicSalary: 45000,
              houseRent: 15000,
              medicalAllowance: 2000,
              transportAllowance: 2000,
            },
          });

          return { tenant: dbTenant, adminUser: dbAdminUser, adminStaff: dbAdminStaff };
        });

        // Keep memory mirrors in sync cleanly
        staffSyncService._mirrorIntoMemoryStaff(txResult.adminUser, tenantCode, txResult.adminStaff);
        return txResult;
      } catch (txErr) {
        // Only fall through to memory mode if DB connection is unavailable
        if (!String(txErr.message).includes('connect') && !String(txErr.message).includes('Can\'t reach')) {
          throw txErr;
        }
      }
    }

    // Memory-Safe Atomic Creation (Tenant + Primary INSTITUTE_ADMIN User + StaffMember)
    const tenant = await tenantRepository.createTenant({
      name,
      nameBn: nameBn || name,
      subdomain: cleanSubdomain,
      code: tenantCode,
      instituteType,
      email: email || adminEmail,
      phone: phone || adminPhone || '',
      addressLine1: addressLine1 || 'Campus Location',
      district: district || 'Dhaka',
      subscriptionStatus,
      billingCycle,
      billingModel,
      maxStudentsLimit,
      fixedMonthlyRate,
      perStudentRate,
      rentAmount: price,
      monthlyFee: price,
      subscriptionStartDate: subscriptionStartDate ? new Date(subscriptionStartDate) : new Date(),
      subscriptionExpiryDate: subscriptionExpiryDate ? new Date(subscriptionExpiryDate) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      isTypeLocked: true,
      plan: {
        name: planName,
        price,
        features: {},
      },
    });

    // Create Initial Primary Institute Admin User
    const adminUser = await userRepository.createUser({
      tenantId: tenant.id,
      username: adminEmail.split('@')[0],
      email: adminEmail,
      phone: adminPhone || phone || '',
      fullName: adminFullName || `${name} Admin`,
      designation: 'Principal / Institute Admin',
      role: 'INSTITUTE_ADMIN',
      password: adminPassword,
    });

    // Simultaneously create linked StaffMember HR profile
    const adminStaff = await staffSyncService.ensureStaffForUser(adminUser, tenant);

    return { tenant, adminUser, adminStaff };
  }

  async updateTenantRentalTerms(tenantId, terms) {
    return tenantRepository.updateTenantRentalTerms(tenantId, terms);
  }

  async updateTenantStatus(tenantId, status) {
    return tenantRepository.updateSubscriptionStatus(tenantId, status);
  }

  async updateTenantPlan(tenantId, planName, planPrice) {
    return tenantRepository.updatePlan(tenantId, planName, planPrice);
  }

  async updateTenantFeatures(tenantId, featuresMap) {
    return tenantRepository.batchUpdateFeatures(tenantId, featuresMap);
  }

  async getPlatformRevenueStats() {
    return tenantRepository.getPlatformRevenueStats();
  }

  async searchTenants(filters = {}, pagination = {}) {
    return tenantRepository.searchTenants(filters, pagination);
  }
}

export default new TenantService();
