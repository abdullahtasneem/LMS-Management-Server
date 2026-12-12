/**
 * Phase 3 Extensions Service
 * 1. Dynamic Admission Custom Fields
 * 2. Admission-Month vs Year-Start Billing Calculation
 * 3. Staff Full / Partial Payment & Persistent History
 * 4. Full Profile View & Self-Update
 */

const admissionCustomFields = new Map();
const staffPaymentHistories = new Map();
const userProfiles = new Map();

class Phase3ExtensionsService {
  // 1. Dynamic Admission Custom Fields
  saveAdmissionCustomFields(studentId, customFields = {}) {
    if (!studentId || typeof customFields !== 'object') return {};
    const existing = admissionCustomFields.get(studentId) || {};
    const merged = { ...existing, ...customFields };
    admissionCustomFields.set(studentId, merged);
    return merged;
  }

  getAdmissionCustomFields(studentId) {
    return admissionCustomFields.get(studentId) || {};
  }

  // 2. Student Billing Start Calculation
  calculateBillableMonths(admissionDateInput, billingStartPolicy = 'ADMISSION_MONTH') {
    const admissionDate = admissionDateInput ? new Date(admissionDateInput) : new Date();
    const startMonth = billingStartPolicy === 'YEAR_START' ? 1 : (admissionDate.getMonth() + 1);
    const months = [];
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

  // 3. Staff Full / Partial Payment & Persistent History
  recordStaffPayment({ staffId, totalSalary, paidAmount, note = '' }) {
    const total = Number(totalSalary) || 0;
    const paid = Number(paidAmount) || 0;
    const history = staffPaymentHistories.get(staffId) || [];
    const previouslyPaid = history.reduce((sum, item) => sum + item.paidAmount, 0);
    const cumulativePaid = previouslyPaid + paid;
    const dueAmount = Math.max(0, total - cumulativePaid);
    const status = dueAmount === 0 ? 'FULL' : 'PARTIAL';

    const entry = {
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

  getStaffPaymentHistory(staffId) {
    return staffPaymentHistories.get(staffId) || [];
  }

  // 4. Full Profile View & Self-Update
  getFullProfile(userId, fallbackUser = {}) {
    const stored = userProfiles.get(userId) || {};
    return {
      id: userId,
      ...fallbackUser,
      ...stored,
    };
  }

  updateOwnProfile(userId, updates = {}) {
    const current = userProfiles.get(userId) || {};
    const allowed = ['fullName', 'phone', 'email', 'address', 'bio', 'avatarUrl', 'preferredLocale'];
    const next = { ...current };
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

module.exports = new Phase3ExtensionsService();
