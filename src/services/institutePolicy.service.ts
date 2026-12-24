export type InstituteType =
  | 'SCHOOL'
  | 'KINDERGARTEN_HIGH_SCHOOL'
  | 'COLLEGE'
  | 'ALIA_MADRASA'
  | 'QAWMI_MADRASA'
  | 'UNIVERSITY';

export type CalendarType = 'ENGLISH' | 'BANGLA' | 'HIJRI';
export type BillingStartPolicy = 'ADMISSION_MONTH' | 'YEAR_START';

export interface ShiftConfig {
  name: string;
  entryTime: string;
  lateTime: string;
}

export interface InstitutePolicy {
  tenantId: string;
  instituteType: InstituteType;
  calendarType: CalendarType;
  academicYearLabel: string;
  entryTime: string;
  lateTime: string;
  shifts: ShiftConfig[];
  billingStartPolicy: BillingStartPolicy;
  leaveAutoApproveHours: number;
}

export interface TenantLike {
  id?: string;
  instituteType?: InstituteType;
}

const memoryPolicies = new Map<string, InstitutePolicy>();

function getDefaultPolicy(tenant: TenantLike = {}): InstitutePolicy {
  const instituteType: InstituteType = tenant.instituteType || 'SCHOOL';
  const isMadrasa = instituteType === 'QAWMI_MADRASA' || instituteType === 'ALIA_MADRASA';

  return {
    tenantId: tenant.id || 'default',
    instituteType,
    calendarType: isMadrasa ? 'HIJRI' : 'ENGLISH',
    academicYearLabel: isMadrasa ? '১৪৪৭-১৪৪৮ হিজরি' : '2026',
    entryTime: '08:00',
    lateTime: '08:15',
    shifts: [
      { name: 'Morning', entryTime: '08:00', lateTime: '08:15' },
      { name: 'Day', entryTime: '12:00', lateTime: '12:15' },
    ],
    billingStartPolicy: 'ADMISSION_MONTH',
    leaveAutoApproveHours: 6,
  };
}

class InstitutePolicyService {
  getPolicy(tenant: TenantLike = {}): InstitutePolicy {
    const tenantId = tenant.id || 'default';
    if (!memoryPolicies.has(tenantId)) {
      memoryPolicies.set(tenantId, getDefaultPolicy(tenant));
    }
    return memoryPolicies.get(tenantId)!;
  }

  updatePolicy(
    tenant: TenantLike = {},
    updates: Partial<InstitutePolicy> = {},
    isSuperAdmin = false
  ): InstitutePolicy {
    const current = this.getPolicy(tenant);
    const next: InstitutePolicy = { ...current };

    if (updates.calendarType && ['ENGLISH', 'BANGLA', 'HIJRI'].includes(updates.calendarType)) {
      next.calendarType = updates.calendarType;
    }
    if (typeof updates.academicYearLabel === 'string' && updates.academicYearLabel.trim()) {
      next.academicYearLabel = updates.academicYearLabel.trim();
    }
    if (typeof updates.entryTime === 'string' && /^\d{2}:\d{2}$/.test(updates.entryTime)) {
      next.entryTime = updates.entryTime;
    }
    if (typeof updates.lateTime === 'string' && /^\d{2}:\d{2}$/.test(updates.lateTime)) {
      next.lateTime = updates.lateTime;
    }
    if (Array.isArray(updates.shifts)) {
      next.shifts = updates.shifts;
    }
    if (typeof updates.leaveAutoApproveHours === 'number' && updates.leaveAutoApproveHours >= 0) {
      next.leaveAutoApproveHours = updates.leaveAutoApproveHours;
    }
    if (
      isSuperAdmin &&
      updates.billingStartPolicy &&
      ['ADMISSION_MONTH', 'YEAR_START'].includes(updates.billingStartPolicy)
    ) {
      next.billingStartPolicy = updates.billingStartPolicy;
    }

    memoryPolicies.set(current.tenantId, next);
    return next;
  }

  getAllowedMenus(instituteType: InstituteType = 'SCHOOL') {
    const isMadrasa = instituteType === 'QAWMI_MADRASA' || instituteType === 'ALIA_MADRASA';
    const isUniversity = instituteType === 'UNIVERSITY';

    return {
      showHifzTracker: isMadrasa,
      showSchoolMenus: instituteType === 'SCHOOL' || instituteType === 'KINDERGARTEN_HIGH_SCHOOL',
      showCollegeMenus: instituteType === 'COLLEGE',
      showUniversityMenus: isUniversity,
      showMadrasaMenus: isMadrasa,
      showSmsSystem: false,
      showAiLesson: false,
    };
  }
}

const instance = new InstitutePolicyService();
export default instance;
