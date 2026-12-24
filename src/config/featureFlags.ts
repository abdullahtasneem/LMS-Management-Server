// eslint-disable-next-line @typescript-eslint/no-var-requires
const { INSTITUTE_TYPES } = require('./constants');

export const FEATURE_FLAGS = {
  MODULE_ACADEMIC_CORE: 'MODULE_ACADEMIC_CORE',
  MODULE_NCTB_CURRICULUM: 'MODULE_NCTB_CURRICULUM',
  MODULE_COLLEGE_GROUPS: 'MODULE_COLLEGE_GROUPS',
  MODULE_ALIA_MADRASA: 'MODULE_ALIA_MADRASA',
  MODULE_QAWMI_MARHALA: 'MODULE_QAWMI_MARHALA',
  MODULE_HIFZ_DAILY_TRACKER: 'MODULE_HIFZ_DAILY_TRACKER',
  MODULE_UNIVERSITY_SEMESTER: 'MODULE_UNIVERSITY_SEMESTER',
  MODULE_CREDIT_HOURS: 'MODULE_CREDIT_HOURS',
  MODULE_STUDENT_ADMISSIONS: 'MODULE_STUDENT_ADMISSIONS',
  MODULE_ATTENDANCE: 'MODULE_ATTENDANCE',
  MODULE_FEES_COLLECTION: 'MODULE_FEES_COLLECTION',
  MODULE_EXAMINATION_RESULTS: 'MODULE_EXAMINATION_RESULTS',
  MODULE_SMS_GATEWAY: 'MODULE_SMS_GATEWAY',
  MODULE_REPORT_CARDS: 'MODULE_REPORT_CARDS',
  MODULE_HOSTEL_MANAGEMENT: 'MODULE_HOSTEL_MANAGEMENT',
  MODULE_TRANSPORT: 'MODULE_TRANSPORT',
  MODULE_LIBRARY: 'MODULE_LIBRARY',
  MODULE_STAFF_PAYROLL: 'MODULE_STAFF_PAYROLL',
  MODULE_ONLINE_ADMISSION: 'MODULE_ONLINE_ADMISSION',
  MODULE_BIOMETRIC_ATTENDANCE: 'MODULE_BIOMETRIC_ATTENDANCE',
  MODULE_AI_GENERATOR: 'MODULE_AI_GENERATOR',
  MODULE_LMS: 'MODULE_LMS',
  MODULE_GATEPASS: 'MODULE_GATEPASS',
  MODULE_PUBLIC_WEBSITE: 'MODULE_PUBLIC_WEBSITE',
} as const;

export function getDefaultFeaturesForInstituteType(
  instituteType: string
): Record<string, boolean> {
  const baseFeatures: Record<string, boolean> = {
    [FEATURE_FLAGS.MODULE_ACADEMIC_CORE]: true,
    [FEATURE_FLAGS.MODULE_STUDENT_ADMISSIONS]: true,
    [FEATURE_FLAGS.MODULE_ATTENDANCE]: true,
    [FEATURE_FLAGS.MODULE_FEES_COLLECTION]: true,
    [FEATURE_FLAGS.MODULE_EXAMINATION_RESULTS]: true,
    [FEATURE_FLAGS.MODULE_SMS_GATEWAY]: false, // On hold
    [FEATURE_FLAGS.MODULE_REPORT_CARDS]: true,
    [FEATURE_FLAGS.MODULE_STAFF_PAYROLL]: true,
    [FEATURE_FLAGS.MODULE_AI_GENERATOR]: false, // On hold
    [FEATURE_FLAGS.MODULE_LMS]: true,
    [FEATURE_FLAGS.MODULE_GATEPASS]: true,
    [FEATURE_FLAGS.MODULE_HOSTEL_MANAGEMENT]: false,
    [FEATURE_FLAGS.MODULE_TRANSPORT]: false,
    [FEATURE_FLAGS.MODULE_LIBRARY]: true,
    [FEATURE_FLAGS.MODULE_ONLINE_ADMISSION]: true,
    [FEATURE_FLAGS.MODULE_BIOMETRIC_ATTENDANCE]: false,
    [FEATURE_FLAGS.MODULE_PUBLIC_WEBSITE]: true,
  };

  switch (instituteType) {
    case 'SCHOOL':
    case INSTITUTE_TYPES.SCHOOL:
    case INSTITUTE_TYPES.KINDERGARTEN_HIGH_SCHOOL:
      return {
        ...baseFeatures,
        [FEATURE_FLAGS.MODULE_NCTB_CURRICULUM]: true,
        [FEATURE_FLAGS.MODULE_COLLEGE_GROUPS]: false,
        [FEATURE_FLAGS.MODULE_ALIA_MADRASA]: false,
        [FEATURE_FLAGS.MODULE_QAWMI_MARHALA]: false,
        [FEATURE_FLAGS.MODULE_HIFZ_DAILY_TRACKER]: false,
        [FEATURE_FLAGS.MODULE_UNIVERSITY_SEMESTER]: false,
        [FEATURE_FLAGS.MODULE_CREDIT_HOURS]: false,
        [FEATURE_FLAGS.MODULE_TRANSPORT]: true,
      };
    case INSTITUTE_TYPES.COLLEGE:
      return {
        ...baseFeatures,
        [FEATURE_FLAGS.MODULE_NCTB_CURRICULUM]: true,
        [FEATURE_FLAGS.MODULE_COLLEGE_GROUPS]: true,
        [FEATURE_FLAGS.MODULE_ALIA_MADRASA]: false,
        [FEATURE_FLAGS.MODULE_QAWMI_MARHALA]: false,
        [FEATURE_FLAGS.MODULE_HIFZ_DAILY_TRACKER]: false,
        [FEATURE_FLAGS.MODULE_UNIVERSITY_SEMESTER]: false,
        [FEATURE_FLAGS.MODULE_CREDIT_HOURS]: false,
        [FEATURE_FLAGS.MODULE_HOSTEL_MANAGEMENT]: true,
        [FEATURE_FLAGS.MODULE_TRANSPORT]: true,
      };
    case INSTITUTE_TYPES.ALIA_MADRASA:
      return {
        ...baseFeatures,
        [FEATURE_FLAGS.MODULE_NCTB_CURRICULUM]: true,
        [FEATURE_FLAGS.MODULE_ALIA_MADRASA]: true,
        [FEATURE_FLAGS.MODULE_COLLEGE_GROUPS]: false,
        [FEATURE_FLAGS.MODULE_QAWMI_MARHALA]: false,
        [FEATURE_FLAGS.MODULE_HIFZ_DAILY_TRACKER]: true,
        [FEATURE_FLAGS.MODULE_UNIVERSITY_SEMESTER]: false,
        [FEATURE_FLAGS.MODULE_CREDIT_HOURS]: false,
        [FEATURE_FLAGS.MODULE_HOSTEL_MANAGEMENT]: true,
      };
    case INSTITUTE_TYPES.QAWMI_MADRASA:
      return {
        ...baseFeatures,
        [FEATURE_FLAGS.MODULE_NCTB_CURRICULUM]: false,
        [FEATURE_FLAGS.MODULE_COLLEGE_GROUPS]: false,
        [FEATURE_FLAGS.MODULE_ALIA_MADRASA]: false,
        [FEATURE_FLAGS.MODULE_QAWMI_MARHALA]: true,
        [FEATURE_FLAGS.MODULE_HIFZ_DAILY_TRACKER]: true,
        [FEATURE_FLAGS.MODULE_UNIVERSITY_SEMESTER]: false,
        [FEATURE_FLAGS.MODULE_CREDIT_HOURS]: false,
        [FEATURE_FLAGS.MODULE_HOSTEL_MANAGEMENT]: true,
      };
    case 'UNIVERSITY':
    case INSTITUTE_TYPES.UNIVERSITY:
      return {
        ...baseFeatures,
        [FEATURE_FLAGS.MODULE_NCTB_CURRICULUM]: false,
        [FEATURE_FLAGS.MODULE_COLLEGE_GROUPS]: false,
        [FEATURE_FLAGS.MODULE_ALIA_MADRASA]: false,
        [FEATURE_FLAGS.MODULE_QAWMI_MARHALA]: false,
        [FEATURE_FLAGS.MODULE_HIFZ_DAILY_TRACKER]: false,
        [FEATURE_FLAGS.MODULE_UNIVERSITY_SEMESTER]: true,
        [FEATURE_FLAGS.MODULE_CREDIT_HOURS]: true,
        [FEATURE_FLAGS.MODULE_HOSTEL_MANAGEMENT]: true,
        [FEATURE_FLAGS.MODULE_TRANSPORT]: true,
      };
    default:
      return baseFeatures;
  }
}

export function resolveTenantFeatures(
  instituteType: string,
  planFeatures: Record<string, unknown> = {},
  tenantOverrides: Array<{ featureKey?: string; isEnabled?: boolean }> = []
): Record<string, boolean> {
  const defaults = getDefaultFeaturesForInstituteType(instituteType);
  const combined: Record<string, boolean> = { ...defaults };

  if (typeof planFeatures === 'object' && planFeatures !== null) {
    for (const [key, value] of Object.entries(planFeatures)) {
      if (typeof value === 'boolean') {
        combined[key] = value;
      }
    }
  }

  if (Array.isArray(tenantOverrides)) {
    for (const override of tenantOverrides) {
      if (override.featureKey && typeof override.isEnabled === 'boolean') {
        combined[override.featureKey] = override.isEnabled;
      }
    }
  }

  return combined;
}
