import type { BillingStartPolicy } from './institutePolicy.service';

export interface StaffPaymentEntry {
  id: string;
  staffId: string;
  totalSalary: number;
  paidAmount: number;
  cumulativePaid: number;
  dueAmount: number;
  status: 'FULL' | 'PARTIAL';
  note: string;
  paidAt: string;
}

const admissionCustomFields = new Map<string, Record<string, unknown>>();
const staffPaymentHistories = new Map<string, StaffPaymentEntry[]>();
const userProfiles = new Map<string, Record<string, unknown>>();

class Phase3ExtensionsService {
  saveAdmissionCustomFields(
    studentId: string,
    customFields: Record<string, unknown> = {}
  ): Record<string, unknown> {
    if (!studentId || typeof customFields !== 'object') return {};
    const existing = admissionCustomFields.get(studentId) || {};
    const merged = { ...existing, ...customFields };
    admissionCustomFields.set(studentId, merged);
    return merged;
  }

  getAdmissionCustomFields(studentId: string): Record<string, unknown> {
    return admissionCustomFields.get(studentId) || {};
  }

  calculateBillableMonths(
    admissionDateInput?: string | Date,
    billingStartPolicy: BillingStartPolicy = 'ADMISSION_MONTH'
  ) {
    const admissionDate = admissionDateInput ? new Date(admissionDateInput) : new Date();
    const startMonth = billingStartPolicy === 'YEAR_START' ? 1 : admissionDate.getMonth() + 1;
    const months: number[] = [];
    for (let m = startMonth; m <= 12; m++) {
      months.push(m);
    }
    return {
      billingStartPolicy,
      admissionMonth: admissionDate.getMonth() + 1,
      startMonth,
      billableMonths: months,
      totalMonthsCount: months.length,
    };
  }

  recordStaffPayment(params: {
    staffId: string;
    totalSalary: number;
    paidAmount: number;
    note?: string;
  }) {
    const { staffId, totalSalary, paidAmount, note = '' } = params;
    const total = Number(totalSalary) || 0;
    const paid = Number(paidAmount) || 0;
    const history = staffPaymentHistories.get(staffId) || [];
    const previouslyPaid = history.reduce((sum, item) => sum + item.paidAmount, 0);
    const cumulativePaid = previouslyPaid + paid;
    const dueAmount = Math.max(0, total - cumulativePaid);
    const status: 'FULL' | 'PARTIAL' = dueAmount === 0 ? 'FULL' : 'PARTIAL';

    const entry: StaffPaymentEntry = {
      id: `SP-${Date.now()}`,
      staffId,
      totalSalary: total,
      paidAmount: paid,
      cumulativePaid,
      dueAmount,
      status,
      note,
      paidAt: new Date().toISOString(),
    };
    history.push(entry);
    staffPaymentHistories.set(staffId, history);
    return { entry, history };
  }

  getStaffPaymentHistory(staffId: string): StaffPaymentEntry[] {
    return staffPaymentHistories.get(staffId) || [];
  }

  getFullProfile(userId: string, fallbackUser: Record<string, unknown> = {}) {
    const stored = userProfiles.get(userId) || {};
    return {
      id: userId,
      ...fallbackUser,
      ...stored,
    };
  }

  updateOwnProfile(userId: string, updates: Record<string, unknown> = {}) {
    const current = userProfiles.get(userId) || {};
    const allowed = ['fullName', 'phone', 'email', 'address', 'bio', 'avatarUrl', 'preferredLocale'];
    const next: Record<string, unknown> = { ...current };
    for (const key of allowed) {
      if (updates[key] !== undefined) {
        next[key] = updates[key];
      }
    }
    next.updatedAt = new Date().toISOString();
    userProfiles.set(userId, next);
    return next;
  }
}

const instance = new Phase3ExtensionsService();
export default instance;
