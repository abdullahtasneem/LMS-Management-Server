/**
 * Super Admin Controller
 * Manages SaaS Multi-Tenant Platform, Tenants, Plans, Subscriptions, Platform Revenue,
 * and Impersonate/Support login.
 */

const _tenantService_mod = require('../services/tenant.service');


const tenantService = _tenantService_mod?.default || _tenantService_mod;
const _userRepository_mod = require('../repositories/user.repository');

const userRepository = _userRepository_mod?.default || _userRepository_mod;
const { INSTITUTE_METADATA } = require('../config/constants');
const { resolveTenantFeatures } = require('../config/featureFlags');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class SuperAdminController {
  /**
   * Super Admin Dashboard Console (with Search, Filtering & Server-Side Pagination)
   */
  async index(req, res, next) {
    try {
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 20;

      const [stats, searchResult, revenue] = await Promise.all([
        tenantService.getPlatformStats().catch(() => ({ totalTenants: 0, activeTenants: 0, trialTenants: 0 })),
        tenantService.searchTenants(req.query, { page, limit }).catch(() => ({ tenants: [], total: 0, page: 1, limit: 20, totalPages: 1, filters: {} })),
        tenantService.getPlatformRevenueStats().catch(() => ({ totalMRR: 0, totalARR: 0, activeSubscribers: 0 })),
      ]);

      const tenants = (searchResult.tenants || []).map((t) => ({
        ...t,
        computedFeatures: resolveTenantFeatures(t.instituteType, t.plan?.features || {}, t.featureOverrides || []),
      }));

      const pagination = {
        total: searchResult.total,
        page: searchResult.page,
        limit: searchResult.limit,
        totalPages: searchResult.totalPages,
      };

      const filters = {
        q: req.query.q || req.query.search || '',
        type: req.query.type || req.query.instituteType || 'ALL',
        status: req.query.status || req.query.subscriptionStatus || 'ALL',
      };

      const isApiRequest = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html'));

      if (isApiRequest) {
        return res.json({
          success: true,
          stats: stats || {},
          revenue: revenue || {},
          tenants: tenants || [],
          pagination,
          filters,
        });
      }

      const viewData = {
        layout: 'layouts/superadmin',
        title: 'সেন্ট্রাল প্ল্যাটফর্ম সুপার অ্যাডমিন কনসোল - RizeX EduCloud',
        activeMenu: 'superadmin-dashboard',
        stats: stats || {},
        tenants: tenants || [],
        pagination,
        filters,
        revenue: revenue || {},
        instituteMetadata: INSTITUTE_METADATA || {},
        currentUser: req.user || null,
      };

      res.render('superadmin/index', viewData);
    } catch (err) {
      logger.error('Error in SuperAdminController.index:', err);
      next(err);
    }
  }

  /**
   * Toggle or update tenant subscription status (ACTIVE, SUSPENDED, TRIAL)
   */
  async updateTenantStatus(req, res, next) {
    try {
      const tenantId = req.params.id;
      const { status } = req.body;

      if (!tenantId || !status) {
        return res.status(400).json({ success: false, message: 'Tenant ID and status are required' });
      }

      const updated = await tenantService.updateTenantStatus(tenantId, status);
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Tenant not found' });
      }

      logger.info(`[SuperAdmin] Tenant ${tenantId} status updated to ${status}`);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, message: `Tenant status updated to ${status}`, tenant: updated });
      }

      req.session = req.session || {};
      req.session.flash = { type: 'success', message: `প্রতিষ্ঠানের স্ট্যাটাস সফলভাবে '${status}' এ পরিবর্তন করা হয়েছে।` };
      res.redirect('/super-admin');
    } catch (err) {
      logger.error('Error updating tenant status:', err);
      next(err);
    }
  }

  /**
   * Super Admin SaaS Tenant Provisioning with Strict Type Locking and Admin Creation
   */
  async provisionTenant(req, res, next) {
    try {
      const {
        name,
        nameBn,
        subdomain,
        code,
        instituteType,
        email,
        phone,
        addressLine1,
        district,
        planName,
        billingCycle,
        billingModel,
        maxStudentsLimit,
        fixedMonthlyRate,
        perStudentRate,
        rentAmount,
        subscriptionStartDate,
        subscriptionExpiryDate,
        subscriptionStatus,
        adminFullName,
        adminEmail,
        adminPhone,
        adminPassword,
      } = req.body;

      if (!name || !subdomain || !instituteType || !adminEmail || !adminPassword) {
        if (req.xhr || req.headers.accept?.includes('application/json')) {
          return res.status(400).json({
            success: false,
            message: 'প্রতিষ্ঠানের নাম, সাবডোমেন, প্রতিষ্ঠান টাইপ এবং অ্যাডমিন ইমেইল/পাসওয়ার্ড আবশ্যক।',
          });
        }
        req.session = req.session || {};
        req.session.flash = { type: 'error', message: 'সকল আবশ্যক তথ্য পূরণ করুন।' };
        return res.redirect('/super-admin');
      }

      const parsedBillingModel = billingModel || 'FIXED_MONTHLY';
      const parsedMaxStudents = parseInt(maxStudentsLimit, 10) || 0;
      const parsedFixedRate = parseFloat(fixedMonthlyRate || rentAmount) || 5000;
      const parsedPerStudentRate = parseFloat(perStudentRate) || 25;
      const computedRent = parsedBillingModel === 'PER_STUDENT'
        ? (parsedMaxStudents * parsedPerStudentRate)
        : (rentAmount ? Number(rentAmount) : parsedFixedRate);

      const { tenant, adminUser } = await tenantService.provisionTenant({
        name,
        nameBn,
        subdomain,
        code,
        instituteType,
        email,
        phone,
        addressLine1,
        district,
        planName: planName || 'Standard School Pro',
        billingCycle: billingCycle || 'MONTHLY',
        billingModel: parsedBillingModel,
        maxStudentsLimit: parsedMaxStudents,
        fixedMonthlyRate: parsedFixedRate,
        perStudentRate: parsedPerStudentRate,
        rentAmount: computedRent,
        subscriptionStartDate: subscriptionStartDate || new Date(),
        subscriptionExpiryDate: subscriptionExpiryDate || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        subscriptionStatus: subscriptionStatus || 'ACTIVE',
        adminFullName,
        adminEmail,
        adminPhone,
        adminPassword,
      });

      logger.info(`[SuperAdmin] Successfully provisioned tenant: ${tenant.name} (${tenant.subdomain}) with admin ${adminUser.email}`);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({
          success: true,
          message: `প্রতিষ্ঠান '${tenant.name}' সফলভাবে প্রোভিশন করা হয়েছে এবং অ্যাডমিন অ্যাকাউন্ট সক্রিয় হয়েছে।`,
          tenant,
          adminUser: {
            id: adminUser.id,
            email: adminUser.email,
            role: adminUser.role,
          },
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `অভিনন্দন! '${tenant.name}' প্রতিষ্ঠানটি সফলভাবে প্রোভিশন করা হয়েছে এবং অ্যাডমিন অ্যাকাউন্ট তৈরি হয়েছে।`,
      };
      res.redirect('/super-admin');
    } catch (err) {
      logger.error('Error in SuperAdminController.provisionTenant:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: err.message });
      }
      req.session = req.session || {};
      req.session.flash = { type: 'error', message: err.message };
      res.redirect('/super-admin');
    }
  }

  /**
   * Update Tenant Rental Terms, Billing Cycle, Expiry, Status, and Type
   */
  async updateTenantRental(req, res, next) {
    try {
      const tenantId = req.params.id;
      const {
        rentAmount,
        billingCycle,
        billingModel,
        maxStudentsLimit,
        fixedMonthlyRate,
        perStudentRate,
        subscriptionStartDate,
        subscriptionExpiryDate,
        subscriptionStatus,
        planName,
        instituteType,
      } = req.body;

      if (!tenantId) {
        return res.status(400).json({ success: false, message: 'Tenant ID is required' });
      }

      const updated = await tenantService.updateTenantRentalTerms(tenantId, {
        rentAmount: rentAmount !== undefined ? Number(rentAmount) : undefined,
        billingCycle,
        billingModel,
        maxStudentsLimit: maxStudentsLimit !== undefined ? parseInt(maxStudentsLimit, 10) : undefined,
        fixedMonthlyRate: fixedMonthlyRate !== undefined ? parseFloat(fixedMonthlyRate) : undefined,
        perStudentRate: perStudentRate !== undefined ? parseFloat(perStudentRate) : undefined,
        subscriptionStartDate,
        subscriptionExpiryDate,
        subscriptionStatus,
        planName,
        instituteType,
      });

      if (!updated) {
        return res.status(404).json({ success: false, message: 'Tenant not found' });
      }

      logger.info(`[SuperAdmin] Tenant ${tenantId} rental terms updated:`, req.body);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'প্রতিষ্ঠানের রেন্টাল ও সাবস্ক্রিপশন শর্তাবলী সফলভাবে আপডেট হয়েছে।',
          tenant: updated,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `প্রতিষ্ঠানের রেন্টাল ও সাবস্ক্রিপশন শর্তাবলী সফলভাবে আপডেট হয়েছে।`,
      };
      res.redirect('/super-admin');
    } catch (err) {
      logger.error('Error in SuperAdminController.updateTenantRental:', err);
      next(err);
    }
  }

  /**
   * Update tenant SaaS subscription plan
   */
  async updateTenantPlan(req, res, next) {
    try {
      const tenantId = req.params.id;
      const { planName, price } = req.body;

      if (!tenantId || !planName) {
        return res.status(400).json({ success: false, message: 'Tenant ID and Plan Name are required' });
      }

      const updated = await tenantService.updateTenantPlan(tenantId, planName, price);
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Tenant not found' });
      }

      logger.info(`[SuperAdmin] Tenant ${tenantId} plan upgraded to ${planName}`);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, message: `Tenant plan updated to ${planName}`, tenant: updated });
      }

      req.session = req.session || {};
      req.session.flash = { type: 'success', message: `প্রতিষ্ঠানের সাবস্ক্রিপশন প্ল্যান '${planName}' এ আপডেট হয়েছে।` };
      res.redirect('/super-admin');
    } catch (err) {
      logger.error('Error updating tenant plan:', err);
      next(err);
    }
  }

  /**
   * Update tenant feature overrides (Level 1 Module Control)
   */
  async updateTenantFeatures(req, res, next) {
    try {
      const tenantId = req.params.id;
      const features = req.body.features || req.body;

      if (!tenantId) {
        return res.status(400).json({ success: false, message: 'Tenant ID is required' });
      }

      const featureMap = {};
      const modalModuleKeys = [
        'MODULE_STAFF_PAYROLL',
        'MODULE_FEES_COLLECTION',
        'MODULE_EXAMINATION_RESULTS',
        'MODULE_SMS_GATEWAY',
        'MODULE_AI_GENERATOR',
        'MODULE_LMS',
        'MODULE_GATEPASS',
        'MODULE_HIFZ_DAILY_TRACKER',
        'MODULE_PUBLIC_WEBSITE',
      ];
      if (features.__submittedModules) {
        for (const k of modalModuleKeys) {
          const val = features[k];
          featureMap[k] = val === true || val === 'true' || val === 'on' || val === 1 || val === '1';
        }
      }
      for (const [key, val] of Object.entries(features)) {
        if (key.startsWith('MODULE_') || key.includes('FEATURE_')) {
          featureMap[key] = val === true || val === 'true' || val === 'on' || val === 1 || val === '1';
        }
      }
      if (features.cmsEnabled !== undefined) {
        featureMap.MODULE_PUBLIC_WEBSITE =
          features.cmsEnabled === true || features.cmsEnabled === 'true' || features.cmsEnabled === 'on' || features.cmsEnabled === 1 || features.cmsEnabled === '1';
      }

      const updated = await tenantService.updateTenantFeatures(tenantId, featureMap);
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Tenant not found' });
      }

      logger.info(`[SuperAdmin] Tenant ${tenantId} features updated:`, featureMap);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: 'প্রতিষ্ঠানের মডিউল প্যাকেজ সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
          features: featureMap,
          tenant: updated,
        });
      }

      req.session = req.session || {};
      req.session.flash = { type: 'success', message: 'প্রতিষ্ঠানের মডিউল ও ফিচার সেটিংস সফলভাবে সংরক্ষিত হয়েছে।' };
      res.redirect('/super-admin');
    } catch (err) {
      logger.error('Error updating tenant features:', err);
      next(err);
    }
  }

  /**
   * Platform Revenue Analytics API & HTML Dashboard
   */
  async getRevenueStats(req, res, next) {
    try {
      const revenue = await tenantService.getPlatformRevenueStats().catch(() => ({
        totalMRR: 0,
        totalARR: 0,
        activeSubscribers: 0,
        trialSubscribers: 0,
        suspendedSubscribers: 0,
        expiredSubscribers: 0,
        planBreakdown: {},
        planRevenue: {},
      }));

      // Content negotiation: Check if client explicitly requests JSON API response
      const isJsonFormat = req.query.format === 'json';
      const isHtmlFormat = req.query.format === 'html';
      const isApiPath = req.path.startsWith('/api') || req.baseUrl.startsWith('/api') || req.path.endsWith('/json');
      const isXhr = !!req.xhr;
      const acceptsHeader = req.headers.accept || '';
      // JSON is only served if client specifically requested JSON without accepting text/html (or via xhr/format/api)
      const acceptsJsonOnly = acceptsHeader.includes('application/json') && !acceptsHeader.includes('text/html');

      const isApiRequest = (isJsonFormat || isApiPath || isXhr || acceptsJsonOnly) && !isHtmlFormat;

      if (isApiRequest) {
        return res.json({ success: true, revenue: revenue || {} });
      }

      const [rawTenants, stats] = await Promise.all([
        tenantService.getAllTenants().catch(() => []),
        tenantService.getPlatformStats().catch(() => ({ totalTenants: 0, activeTenants: 0, trialTenants: 0 })),
      ]);

      const tenants = (rawTenants || []).map((t) => ({
        ...t,
        computedFeatures: resolveTenantFeatures(t.instituteType, t.plan?.features || {}, t.featureOverrides || []),
      }));

      const filters = req.query || {};

      const viewData = {
        layout: 'layouts/superadmin',
        title: 'প্ল্যাটফর্ম রেভিনিউ ও SaaS অ্যানালিটিক্স - RizeX EduCloud',
        activeMenu: 'superadmin-revenue',
        revenue: revenue || {},
        tenants: tenants || [],
        stats: stats || {},
        filters,
        currentUser: req.user || null,
      };

      res.render('superadmin/revenue', viewData);
    } catch (err) {
      logger.error('Error getting revenue stats:', err);
      next(err);
    }
  }

  /**
   * Dedicated Platform Revenue JSON Endpoint
   */
  async getRevenueStatsJson(req, res, next) {
    try {
      const revenue = await tenantService.getPlatformRevenueStats().catch(() => ({
        totalMRR: 0,
        totalARR: 0,
        activeSubscribers: 0,
        trialSubscribers: 0,
        suspendedSubscribers: 0,
        expiredSubscribers: 0,
        planBreakdown: {},
        planRevenue: {},
      }));
      return res.json({ success: true, revenue: revenue || {} });
    } catch (err) {
      logger.error('Error getting revenue stats JSON:', err);
      next(err);
    }
  }

  /**
   * Impersonate Tenant (Login-as-tenant for support)
   */
  async impersonateTenant(req, res, next) {
    try {
      const tenantId = req.params.tenantId;
      const tenant = await tenantService.getAllTenants().then(list => list.find(t => t.id === tenantId || t.subdomain === tenantId));

      if (!tenant) {
        return res.status(404).render('errors/404', { title: 'Tenant Not Found', message: 'প্রতিষ্ঠানটি পাওয়া যায়নি।' });
      }

      // Find tenant admin or use current user with tenant context
      let tenantAdmin = await userRepository.findByUsernameOrEmail(tenant.id, 'admin');
      if (!tenantAdmin) {
        tenantAdmin = {
          id: `usr-admin-${tenant.subdomain}`,
          tenantId: tenant.id,
          username: `admin_${tenant.subdomain}`,
          fullName: `${tenant.name} Administrator`,
          role: 'INSTITUTE_ADMIN',
          status: 'ACTIVE',
        };
      }

      // Impersonate session
      if (req.session) {
        req.session.impersonatedFrom = req.user ? req.user.id : 'superadmin';
        req.session.user = tenantAdmin;
        req.session.tenantSubdomain = tenant.subdomain;
        req.session.flash = {
          type: 'success',
          message: `ইমপারসোনেশন সক্রিয়: আপনি এখন '${tenant.name}' হিসেবে ব্রাউজ করছেন।`,
        };
      }

      logger.info(`[SuperAdmin] Impersonated tenant admin for ${tenant.name} (${tenant.id})`);
      res.redirect(`/admin?tenant=${tenant.subdomain}`);
    } catch (err) {
      logger.error('Error impersonating tenant:', err);
      next(err);
    }
  }

  /**
   * Fast Real-Time Search, Filtering & Paginated Tenants API & View (Step 26)
   */
  async getTenantsPaginated(req, res, next) {
    try {
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 20;

      const searchResult = await tenantService.searchTenants(req.query, { page, limit });

      const tenants = (searchResult.tenants || []).map((t) => ({
        ...t,
        computedFeatures: resolveTenantFeatures(t.instituteType, t.plan?.features || {}, t.featureOverrides || []),
      }));

      const pagination = {
        total: searchResult.total,
        page: searchResult.page,
        limit: searchResult.limit,
        totalPages: searchResult.totalPages,
      };

      const filters = {
        q: req.query.q || req.query.search || '',
        type: req.query.type || req.query.instituteType || 'ALL',
        status: req.query.status || req.query.subscriptionStatus || 'ALL',
      };

      const isApiRequest = req.xhr || req.query.format === 'json' || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html')) || req.path.startsWith('/api/');

      if (isApiRequest) {
        return res.json({
          success: true,
          tenants,
          pagination,
          filters,
        });
      }

      const [stats, revenue] = await Promise.all([
        tenantService.getPlatformStats().catch(() => ({ totalTenants: searchResult.total, activeTenants: 0, trialTenants: 0 })),
        tenantService.getPlatformRevenueStats().catch(() => ({ totalMRR: 0, totalARR: 0, activeSubscribers: 0 })),
      ]);

      const viewData = {
        layout: 'layouts/superadmin',
        title: 'নিবন্ধিত শিক্ষা প্রতিষ্ঠান অনুসন্ধান - RizeX EduCloud',
        activeMenu: 'superadmin-dashboard',
        stats: stats || {},
        tenants,
        pagination,
        filters,
        revenue: revenue || {},
        instituteMetadata: INSTITUTE_METADATA || {},
        currentUser: req.user || null,
      };

      res.render('superadmin/index', viewData);
    } catch (err) {
      logger.error('Error in SuperAdminController.getTenantsPaginated:', err);
      next(err);
    }
  }

  /**
   * Super Admin Password Reset Tool (Step 26)
   * Resets Institute Admin credentials with custom or auto-generated strong password.
   */
  async resetAdminPassword(req, res, next) {
    try {
      const tenantId = req.params.tenantId || req.params.id;
      let { password, autoGenerate } = req.body;

      if (!tenantId) {
        return res.status(400).json({ success: false, message: 'Tenant ID is required' });
      }

      const tenant = await tenantService.getAllTenants().then((list) => list.find((t) => t.id === tenantId || t.subdomain === tenantId));
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'প্রতিষ্ঠানটি পাওয়া যায়নি।' });
      }

      // Generate strong password if autoGenerate requested or password is blank
      if (autoGenerate === true || autoGenerate === 'true' || !password || String(password).trim().length === 0) {
        const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        const lower = 'abcdefghjkmnpqrstuvwxyz';
        const digits = '23456789';
        const symbols = '@#$%&*!';
        const all = upper + lower + digits + symbols;
        let generated = 'RzX@';
        for (let i = 0; i < 6; i++) {
          generated += all[Math.floor(Math.random() * all.length)];
        }
        generated += digits[Math.floor(Math.random() * digits.length)];
        password = generated;
      } else {
        password = String(password).trim();
        if (password.length < 6) {
          return res.status(400).json({ success: false, message: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
        }
      }

      // Find primary Institute Admin or provision if not yet created
      let admin = await userRepository.findAdminByTenantId(tenant.id);
      if (!admin) {
        admin = await userRepository.findByUsernameOrEmail(tenant.id, 'admin');
      }

      if (!admin) {
        admin = await userRepository.createUser({
          tenantId: tenant.id,
          username: `admin_${tenant.subdomain}`,
          email: tenant.email || `admin@${tenant.subdomain}.edu.bd`,
          phone: tenant.phone || '',
          fullName: `${tenant.name} Administrator`,
          designation: 'Principal / Institute Admin',
          role: 'INSTITUTE_ADMIN',
          password,
        });
        const _staffSyncService_mod = require('../services/staffSync.service');

        const staffSyncService = _staffSyncService_mod?.default || _staffSyncService_mod;
        await staffSyncService.ensureStaffForUser(admin, tenant);
      } else {
        await userRepository.updatePassword(admin.id, password);
        const _staffSyncService_mod = require('../services/staffSync.service');

        const staffSyncService = _staffSyncService_mod?.default || _staffSyncService_mod;
        await staffSyncService.ensureStaffForUser(admin, tenant);
      }

      logger.info(`[SuperAdmin] Successfully reset password for Institute Admin (${admin.email || admin.username}) of tenant ${tenant.name} (${tenant.id})`);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({
          success: true,
          message: `'${tenant.name}' এর অ্যাডমিন পাসওয়ার্ড সফলভাবে রিসেট করা হয়েছে।`,
          tenantId: tenant.id,
          tenantName: tenant.name,
          adminId: admin.id,
          adminEmail: admin.email,
          adminUsername: admin.username,
          adminName: admin.fullName,
          newPassword: password,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `'${tenant.name}' এর অ্যাডমিন পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে। নতুন পাসওয়ার্ড: ${password}`,
      };
      res.redirect('/super-admin');
    } catch (err) {
      logger.error('Error in SuperAdminController.resetAdminPassword:', err);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(500).json({ success: false, message: err.message });
      }
      next(err);
    }
  }
}

export default new SuperAdminController();
