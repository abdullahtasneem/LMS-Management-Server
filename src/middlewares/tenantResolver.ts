/**
 * Tenant Resolution Middleware for RizeX Multi-Tenant SaaS
 */

import { Request, Response, NextFunction } from 'express';
import { RESERVED_SUBDOMAINS, INSTITUTE_METADATA } from '../config/constants';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { resolveTenantFeatures } = require('../config/featureFlags');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const __tenantRepo_mod = require('../repositories/tenant.repository');
const _tenantRepo = __tenantRepo_mod?.default || __tenantRepo_mod;
const tenantRepository = _tenantRepo.default || _tenantRepo;
import logger from '../utils/logger';

function extractSubdomain(hostname: string, baseDomain: string): string | null {
  if (!hostname) return null;

  const hostWithoutPort = hostname.split(':')[0].toLowerCase();
  const baseWithoutPort = (baseDomain || 'localhost').split(':')[0].toLowerCase();

  if (baseWithoutPort === 'localhost') {
    const parts = hostWithoutPort.split('.');
    if (parts.length > 1 && parts[parts.length - 1] === 'localhost') {
      return parts[0];
    }
    return null;
  }

  if (hostWithoutPort.endsWith(baseWithoutPort)) {
    const subPart = hostWithoutPort.slice(0, -(baseWithoutPort.length + 1));
    return subPart.length > 0 ? subPart : null;
  }

  return null;
}

export async function tenantResolver(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    res.locals.locale = res.locals.locale || 'bn';
    const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
    const hostHeader = req.headers.host || req.hostname || '';

    const querySubdomain = req.query.tenant
      ? String(req.query.tenant).trim().toLowerCase()
      : null;
    const headerSubdomain = req.headers['x-tenant-subdomain']
      ? String(req.headers['x-tenant-subdomain']).trim().toLowerCase()
      : null;
    const headerTenantId = req.headers['x-tenant-id']
      ? String(req.headers['x-tenant-id']).trim()
      : null;

    const hostSubdomain = extractSubdomain(hostHeader, baseDomain);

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
    let resolvedSubdomain: string | null =
      querySubdomain ||
      headerSubdomain ||
      hostSubdomain ||
      sessionSubdomain ||
      cookieSubdomain ||
      null;

    const superAdminSubdomain = (
      process.env.SUPER_ADMIN_SUBDOMAIN || 'admin'
    ).toLowerCase();
    const isReserved = resolvedSubdomain
      ? RESERVED_SUBDOMAINS.includes(resolvedSubdomain)
      : false;

    if (
      resolvedSubdomain === 'admin' ||
      resolvedSubdomain === superAdminSubdomain ||
      (isReserved && resolvedSubdomain === 'admin')
    ) {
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
      res.status(404).render('errors/404', {
        layout: false,
        title: 'Not Found',
        message: `The reserved portal '${resolvedSubdomain}' is not accessible directly.`,
      });
      return;
    }

    if (!resolvedSubdomain) {
      if (
        req.path === '/' ||
        req.path.startsWith('/super-admin') ||
        req.path.startsWith('/superadmin')
      ) {
        req.isSuperAdmin = true;
        req.tenant = null;
        req.tenantId = null;
        res.locals.isSuperAdmin = true;
        res.locals.tenant = null;
        res.locals.currentTenantSubdomain = 'admin';
        res.locals.features = {};
        return next();
      }
      resolvedSubdomain = 'school';
      if (req.session) req.session.tenantSubdomain = 'school';
      res.cookie('rizex_tenant', 'school', { maxAge: 30 * 86400000 });
    }

    let tenant: any = null;

    if (headerTenantId) {
      tenant = await tenantRepository.findById(headerTenantId);
    } else if (resolvedSubdomain) {
      tenant = await tenantRepository.findBySubdomain(resolvedSubdomain);
    } else {
      tenant = await tenantRepository.findByCustomDomain(hostHeader.split(':')[0]);
    }

    if (!tenant) {
      logger.warn(
        `Tenant not found for subdomain/host: '${resolvedSubdomain || hostHeader}'`
      );
      res.status(404).render('errors/404', {
        layout: false,
        title: 'Institution Not Found',
        subdomain: resolvedSubdomain || hostHeader,
        message: `No educational institution is registered at this address (${resolvedSubdomain || hostHeader}). Please verify your institution's web address or contact RizeX Support.`,
      });
      return;
    }

    const isSuperAdminRoute =
      req.path.startsWith('/super-admin') ||
      req.originalUrl?.startsWith('/super-admin');
    if (
      !isSuperAdminRoute &&
      (tenant.isSuspended || tenant.subscriptionStatus === 'SUSPENDED')
    ) {
      logger.warn(
        `Access attempted on suspended tenant: ${tenant.name} (${tenant.code})`
      );
      res.status(403).render('errors/suspended', {
        layout: false,
        title: 'Portal Access Suspended',
        tenant,
        reason:
          tenant.suspensionReason ||
          'Subscription expired or account administrative hold.',
      });
      return;
    }

    const planFeatures = tenant.plan ? tenant.plan.features : {};
    const features = resolveTenantFeatures(
      tenant.instituteType,
      planFeatures,
      tenant.featureOverrides
    );

    req.isSuperAdmin = false;
    req.tenant = tenant;
    req.tenantId = tenant.id;
    req.instituteType = tenant.instituteType;
    req.features = features;
    req.instituteMeta =
      (INSTITUTE_METADATA as Record<string, any>)[tenant.instituteType] || {};

    res.locals.isSuperAdmin = false;
    res.locals.tenant = tenant;
    res.locals.tenantId = tenant.id;
    res.locals.currentTenantSubdomain = tenant.subdomain;
    res.locals.tenantQuery = `?tenant=${tenant.subdomain}`;
    res.locals.url = (p: string) => p;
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

export default tenantResolver;
