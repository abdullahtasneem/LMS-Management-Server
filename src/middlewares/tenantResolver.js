/**
 * Tenant Resolution Middleware for RizeX Multi-Tenant SaaS
 *
 * Resolves tenant via:
 * 1. Subdomain routing (e.g. school1.rizexems.com or school1.localhost:3000)
 * 2. Custom Domain (e.g. school.ac.bd)
 * 3. Header override (X-Tenant-Subdomain or X-Tenant-Id for API/Mobile app)
 * 4. Query parameter (?tenant=subdomain for dev testing)
 *
 * Attaches tenant, institute_type, subscription details, and active feature flags.
 */

const { RESERVED_SUBDOMAINS, INSTITUTE_METADATA } = require('../config/constants');
const { resolveTenantFeatures } = require('../config/featureFlags');
const tenantRepository = require('../repositories/tenant.repository');
const logger = require('../utils/logger');

/**
 * Parses subdomain from hostname given the configured base domain.
 * @param {string} hostname e.g. "dhakaschool.rizexems.com", "dhakaschool.localhost:3000"
 * @param {string} baseDomain e.g. "rizexems.com" or "localhost:3000"
 * @returns {string|null}
 */
function extractSubdomain(hostname, baseDomain) {
  if (!hostname) return null;

  // Clean ports if present in hostname
  const hostWithoutPort = hostname.split(':')[0].toLowerCase();
  const baseWithoutPort = (baseDomain || 'localhost').split(':')[0].toLowerCase();

  // Handle localhost scenarios (e.g. "dhakaschool.localhost" or "localhost")
  if (baseWithoutPort === 'localhost') {
    const parts = hostWithoutPort.split('.');
    if (parts.length > 1 && parts[parts.length - 1] === 'localhost') {
      return parts[0];
    }
    return null;
  }

  // Handle standard domain e.g. sub.domain.com
  if (hostWithoutPort.endsWith(baseWithoutPort)) {
    const subPart = hostWithoutPort.slice(0, -(baseWithoutPort.length + 1));
    return subPart.length > 0 ? subPart : null;
  }

  return null;
}

/**
 * Tenant resolution middleware
 */
async function tenantResolver(req, res, next) {
  try {
    res.locals.locale = res.locals.locale || 'bn';
    const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
    const hostHeader = req.headers.host || req.hostname || '';

    // 1. Check for manual development query or header overrides
    const querySubdomain = req.query.tenant ? String(req.query.tenant).trim().toLowerCase() : null;
    const headerSubdomain = req.headers['x-tenant-subdomain'] ? String(req.headers['x-tenant-subdomain']).trim().toLowerCase() : null;
    const headerTenantId = req.headers['x-tenant-id'] ? String(req.headers['x-tenant-id']).trim() : null;

    // 2. Extract subdomain from URL
    const hostSubdomain = extractSubdomain(hostHeader, baseDomain);

    // Persist or clear tenant in session & cookie for seamless localhost navigation
    if (querySubdomain) {
      if (querySubdomain === 'admin') {
        if (req.session) delete req.session.tenantSubdomain;
        res.clearCookie('rizex_tenant');
      } else {
        if (req.session) req.session.tenantSubdomain = querySubdomain;
        res.cookie('rizex_tenant', querySubdomain, { maxAge: 30 * 86400000 });
      }
    }

    const sessionSubdomain = req.session?.tenantSubdomain;
    const cookieSubdomain = req.cookies?.rizex_tenant;
    let resolvedSubdomain = querySubdomain || headerSubdomain || hostSubdomain || sessionSubdomain || cookieSubdomain;

    // 3. Check if this is the Super Admin / Central Portal
    const superAdminSubdomain = (process.env.SUPER_ADMIN_SUBDOMAIN || 'admin').toLowerCase();
    const isReserved = resolvedSubdomain ? RESERVED_SUBDOMAINS.includes(resolvedSubdomain) : false;

    if (resolvedSubdomain === 'admin' || resolvedSubdomain === superAdminSubdomain || (isReserved && resolvedSubdomain === 'admin')) {
      req.isSuperAdmin = true;
      req.tenant = null;
      req.tenantId = null;
      res.locals.isSuperAdmin = true;
      res.locals.tenant = null;
      res.locals.currentTenantSubdomain = 'admin';
      res.locals.features = {};
      return next();
    }

    if (isReserved) {
      // Reserved subdomain that is not super admin
      return res.status(404).render('errors/404', {
        layout: false,
        title: 'Not Found',
        message: `The reserved portal '${resolvedSubdomain}' is not accessible directly.`,
      });
    }

    // If still no subdomain resolved on localhost:
    if (!resolvedSubdomain) {
      // If root portal with no tenant selected, open Super Admin Console
      if (req.path === '/' || req.path.startsWith('/super-admin') || req.path.startsWith('/superadmin')) {
        req.isSuperAdmin = true;
        req.tenant = null;
        req.tenantId = null;
        res.locals.isSuperAdmin = true;
        res.locals.tenant = null;
        res.locals.currentTenantSubdomain = 'admin';
        res.locals.features = {};
        return next();
      }
      // For any internal feature route (/students, /attendance, /accounts, etc.), default safely to 'school'
      resolvedSubdomain = 'school';
      if (req.session) req.session.tenantSubdomain = 'school';
      res.cookie('rizex_tenant', 'school', { maxAge: 30 * 86400000 });
    }

    // 4. Resolve Tenant from database
    let tenant = null;

    if (headerTenantId) {
      tenant = await tenantRepository.findById(headerTenantId);
    } else if (resolvedSubdomain) {
      tenant = await tenantRepository.findBySubdomain(resolvedSubdomain);
    } else {
      // Check if hostHeader is a registered custom domain
      tenant = await tenantRepository.findByCustomDomain(hostHeader.split(':')[0]);
    }

    // 5. Handle Tenant Not Found
    if (!tenant) {
      logger.warn(`Tenant not found for subdomain/host: '${resolvedSubdomain || hostHeader}'`);
      return res.status(404).render('errors/404', {
        layout: false,
        title: 'Institution Not Found',
        subdomain: resolvedSubdomain || hostHeader,
        message: `No educational institution is registered at this address (${resolvedSubdomain || hostHeader}). Please verify your institution's web address or contact RizeX Support.`,
      });
    }

    // 6. Handle Suspended or Past-Due Tenant
    const isSuperAdminRoute = req.path.startsWith('/super-admin') || req.originalUrl?.startsWith('/super-admin');
    if (!isSuperAdminRoute && (tenant.isSuspended || tenant.subscriptionStatus === 'SUSPENDED')) {
      logger.warn(`Access attempted on suspended tenant: ${tenant.name} (${tenant.code})`);
      return res.status(403).render('errors/suspended', {
        layout: false,
        title: 'Portal Access Suspended',
        tenant,
        reason: tenant.suspensionReason || 'Subscription expired or account administrative hold.',
      });
    }

    // 7. Resolve Dynamic Feature Flags
    const planFeatures = tenant.plan ? tenant.plan.features : {};
    const features = resolveTenantFeatures(tenant.instituteType, planFeatures, tenant.featureOverrides);

    // 8. Attach metadata and tenant context to Request and View Locals
    req.isSuperAdmin = false;
    req.tenant = tenant;
    req.tenantId = tenant.id;
    req.instituteType = tenant.instituteType;
    req.features = features;
    req.instituteMeta = INSTITUTE_METADATA[tenant.instituteType] || {};

    res.locals.isSuperAdmin = false;
    res.locals.tenant = tenant;
    res.locals.tenantId = tenant.id;
    res.locals.currentTenantSubdomain = tenant.subdomain;
    res.locals.tenantQuery = `?tenant=${tenant.subdomain}`;
    res.locals.url = (path) => path;
    res.locals.instituteType = tenant.instituteType;
    res.locals.features = features;
    res.locals.instituteMeta = req.instituteMeta;
    res.locals.appName = tenant.name || 'RizeX EduCloud';
    res.locals.primaryColor = tenant.primaryColor || '#4f46e5';

    next();
  } catch (error) {
    logger.error('Error in tenant resolution middleware:', error);
    next(error);
  }
}

module.exports = tenantResolver;
