/**
 * Type-Aware Context & Terminology Middleware (Step 20)
 *
 * 1. Enforces Strict Institution Mode Locking:
 *    - Once provisioned by Super Admin, Institute Admins and staff cannot change institute_type.
 *    - Strips/overwrites any mutation attempt on institute_type from non-Super-Admin roles.
 *
 * 2. Injects Dynamic Terminology & Type-Aware Module Helpers:
 *    - res.locals.tenantTerm(termKey, fallback) provides authentic terms (e.g., Jamat/Marhala, Section, Department)
 *    - res.locals.typeConfig exposes boolean flags (isSchool, isCollege, isMadrasa, isQawmi, isAlia, isUniversity)
 */

const { INSTITUTE_METADATA } = require('../config/constants');
const logger = require('../utils/logger');

function typeContextMiddleware(req, res, next) {
  const tenant = req.tenant;
  const isSuperAdmin = req.isSuperAdmin || req.user?.role === 'SUPER_ADMIN' || req.path.startsWith('/super-admin') || req.originalUrl?.startsWith('/super-admin');

  // 1. Strict Institution Mode Locking (Per Tenant - Block non-SuperAdmin mutation)
  if (tenant && req.method !== 'GET' && !isSuperAdmin && (!req.session || !req.session.impersonatedFrom)) {
    if (req.body && (req.body.instituteType !== undefined || req.body.institute_type !== undefined)) {
      const attemptedType = req.body.instituteType || req.body.institute_type;
      if (attemptedType && attemptedType !== tenant.instituteType) {
        logger.warn(`[TypeLock] Unauthorized attempt by ${req.user?.role || 'User'} to switch locked instituteType from ${tenant.instituteType} to ${attemptedType}`);
      }
      // Strictly overwrite/lock back to tenant's permanent instituteType
      req.body.instituteType = tenant.instituteType;
      req.body.institute_type = tenant.instituteType;
    }
  }

  // 2. Build Type Configuration and Terminology
  const activeType = tenant ? (tenant.instituteType || 'SCHOOL') : 'SCHOOL';
  const meta = INSTITUTE_METADATA[activeType] || INSTITUTE_METADATA.SCHOOL || {};
  const terms = meta.terms || {};

  const hasModule = (moduleKey) => {
    if (req.features && typeof req.features[moduleKey] === 'boolean') {
      return req.features[moduleKey];
    }
    return true;
  };

  const isSchool = activeType === 'SCHOOL' || activeType === 'KINDERGARTEN_HIGH_SCHOOL';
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

  const tenantTerm = (key, fallback = '') => {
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

module.exports = { typeContextMiddleware };
