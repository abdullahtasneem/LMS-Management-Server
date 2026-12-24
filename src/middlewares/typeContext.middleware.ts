/**
 * Type-Aware Context & Terminology Middleware (Step 20)
 */

import { Request, Response, NextFunction } from 'express';
import { INSTITUTE_METADATA } from '../config/constants';
import logger from '../utils/logger';

export function typeContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const tenant = req.tenant;
  const isSuperAdmin =
    req.isSuperAdmin ||
    req.user?.role === 'SUPER_ADMIN' ||
    req.path.startsWith('/super-admin') ||
    req.originalUrl?.startsWith('/super-admin');

  if (
    tenant &&
    req.method !== 'GET' &&
    !isSuperAdmin &&
    (!req.session || !req.session.impersonatedFrom)
  ) {
    if (
      req.body &&
      (req.body.instituteType !== undefined ||
        req.body.institute_type !== undefined)
    ) {
      const attemptedType = req.body.instituteType || req.body.institute_type;
      if (attemptedType && attemptedType !== tenant.instituteType) {
        logger.warn(
          `[TypeLock] Unauthorized attempt by ${req.user?.role || 'User'} to switch locked instituteType from ${tenant.instituteType} to ${attemptedType}`
        );
      }
      req.body.instituteType = tenant.instituteType;
      req.body.institute_type = tenant.instituteType;
    }
  }

  const activeType = tenant ? tenant.instituteType || 'SCHOOL' : 'SCHOOL';
  const meta =
    (INSTITUTE_METADATA as Record<string, any>)[activeType] ||
    INSTITUTE_METADATA.SCHOOL ||
    {};
  const terms = meta.terms || {};

  const hasModule = (moduleKey: string): boolean => {
    if (req.features && typeof req.features[moduleKey] === 'boolean') {
      return req.features[moduleKey];
    }
    return true;
  };

  const isSchool =
    activeType === 'SCHOOL' || activeType === 'KINDERGARTEN_HIGH_SCHOOL';
  const isCollege = activeType === 'COLLEGE';
  const isAlia = activeType === 'ALIA_MADRASA';
  const isQawmi = activeType === 'QAWMI_MADRASA';
  const isMadrasa = isAlia || isQawmi;
  const isUniversity = activeType === 'UNIVERSITY';

  const typeConfig = {
    instituteType: activeType,
    isTypeLocked: true,
    meta,
    isSchool,
    isCollege,
    isAlia,
    isQawmi,
    isMadrasa,
    isUniversity,
    hasHifz: isMadrasa && hasModule('MODULE_HIFZ_DAILY_TRACKER'),
    hasSemesters: isUniversity,
    hasClasses: !isUniversity,
    hasNctb: isSchool || isCollege,
    gradingTitle: terms.gradingBn || meta.gradingSystem || 'GPA',
  };

  const tenantTerm = (key: string, fallback = ''): string => {
    const locale = res.locals.locale || req.locale || 'bn';
    if (locale === 'en' && terms[key]) return terms[key];
    if (terms[`${key}Bn`]) return terms[`${key}Bn`];
    if (terms[key]) return terms[key];
    return fallback;
  };

  req.typeConfig = typeConfig;
  req.tenantTerm = tenantTerm;

  res.locals.typeConfig = typeConfig;
  res.locals.tenantTerm = tenantTerm;

  next();
}
