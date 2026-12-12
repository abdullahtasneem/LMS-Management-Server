/**
 * Institute Policy Service
 * Centralizes dynamic institution policies:
 * 1. Academic Year Calendar Type (ENGLISH | BANGLA | HIJRI)
 * 2. Customizable Entry Time & Late Time (per shift/role)
 * 3. Billing Start Policy (ADMISSION_MONTH | YEAR_START) - SuperAdmin controlled
 * 4. Institute-Type Menu Filtering (Madrasa vs School vs College vs University)
 * 5. Leave Auto-GatePass Hour Threshold
 */

const memoryPolicies = new Map();

function getDefaultPolicy(tenant = {}) {
  const instituteType = tenant.instituteType || 'SCHOOL';
  const isMadrasa = instituteType === 'QAWMI_MADRASA' || instituteType === 'ALIA_MADRASA';

  return {
    tenantId: tenant.id || 'default',
    instituteType,
    // 1. Dynamic Academic Year
    calendarType: isMadrasa ? 'HIJRI' : 'ENGLISH', // ENGLISH | BANGLA | HIJRI
    academicYearLabel: isMadrasa ? '১৪৪৭-১৪৪৮ হিজরি' : '2026',

    // 2. Dynamic Entry & Late Time (24h HH:mm)
    entryTime: '08:00',
    lateTime: '08:15',
    shifts: [
      { name: 'Morning', entryTime: '08:00', lateTime: '08:15' },
      { name: 'Day', entryTime: '12:00', lateTime: '12:15' },
    ],

    // 3. Billing Start Policy (SuperAdmin controlled)
    billingStartPolicy: 'ADMISSION_MONTH', // ADMISSION_MONTH | YEAR_START

    // 4. Leave Auto-GatePass Threshold (hours)
    leaveAutoApproveHours: 6,
  };
}

class InstitutePolicyService {
  getPolicy(tenant = {}) {
    const tenantId = tenant.id || 'default';
    if (!memoryPolicies.has(tenantId)) {
      memoryPolicies.set(tenantId, getDefaultPolicy(tenant));
    }
    return memoryPolicies.get(tenantId);
  }

  updatePolicy(tenant = {}, updates = {}, isSuperAdmin = false) {
    const current = this.getPolicy(tenant);
    const next = { ...current };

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
    // Only SuperAdmin can override billingStartPolicy
    if (isSuperAdmin && updates.billingStartPolicy && ['ADMISSION_MONTH', 'YEAR_START'].includes(updates.billingStartPolicy)) {
      next.billingStartPolicy = updates.billingStartPolicy;
    }

    memoryPolicies.set(current.tenantId, next);
    return next;
  }

  /**
   * Returns only the menus relevant to the tenant's instituteType.
   * Ensures Madrasa users don't see School/College/University menus and vice versa.
   */
  getAllowedMenus(instituteType = 'SCHOOL') {
    const isMadrasa = instituteType === 'QAWMI_MADRASA' || instituteType === 'ALIA_MADRASA';
    const isUniversity = instituteType === 'UNIVERSITY';

    return {
      showHifzTracker: isMadrasa,
      showSchoolMenus: instituteType === 'SCHOOL' || instituteType === 'KINDERGARTEN_HIGH_SCHOOL',
      showCollegeMenus: instituteType === 'COLLEGE',
      showUniversityMenus: isUniversity,
      showMadrasaMenus: isMadrasa,
      // Held features
      showSmsSystem: false,
      showAiLesson: false,
    };
  }
}

module.exports = new InstitutePolicyService();
