/**
 * Bangladeshi Phone Number Formatter & Validator
 * Standardizes any local or raw phone format (e.g., 01712-345678, +8801712345678,
 * 1712345678, 01819 000 001, ০১৭১২-০০০০০১) into standard international
 * E.164 format: 8801XXXXXXXXX (13 digits) or +8801XXXXXXXXX.
 */

const BANGLA_TO_ENG: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

export interface StudentPhoneRecord {
  phone?: string | null;
  emergencyPhone?: string | null;
  fullName?: string | null;
  user?: {
    phone?: string | null;
    fullNameBn?: string | null;
    fullName?: string | null;
  } | null;
  guardians?: Array<Record<string, any>>;
  guardian?: Record<string, any>;
  enrollments?: Array<{
    rollNumber?: string | null;
    className?: string | null;
    academicClass?: {
      nameBn?: string | null;
      name?: string | null;
    } | null;
  }>;
}

/**
 * Normalizes any Bangladeshi phone input into international format.
 */
export function formatBdPhoneNumber(input: string | number | null | undefined, includePlus = false): string {
  if (!input) return '';

  let str = String(input).trim();
  str = str.replace(/[০-৯]/g, (char) => BANGLA_TO_ENG[char] || char);
  let digits = str.replace(/[^0-9]/g, '');

  if (!digits) return '';

  if (digits.startsWith('8801')) {
    digits = digits.slice(0, 13);
  } else if (digits.startsWith('01')) {
    digits = '88' + digits.slice(0, 11);
  } else if (digits.startsWith('1') && digits.length === 10) {
    digits = '880' + digits;
  } else if (digits.startsWith('881') && digits.length === 12) {
    digits = '880' + digits.slice(2);
  }

  if (includePlus) {
    return '+' + digits;
  }
  return digits;
}

/**
 * Validates whether the given string represents a valid Bangladeshi mobile number.
 */
export function isValidBdPhoneNumber(input: string | number | null | undefined): boolean {
  if (!input) return false;
  const formatted = formatBdPhoneNumber(input, false);
  return /^8801[3-9]\d{8}$/.test(formatted);
}

/**
 * Formats for display in local Bangladesh format: 01XXX-XXXXXX
 */
export function formatLocalBdDisplay(input: string | number | null | undefined): string {
  const formatted = formatBdPhoneNumber(input, false);
  if (formatted.length === 13 && formatted.startsWith('880')) {
    const local = formatted.slice(2);
    return `${local.slice(0, 5)}-${local.slice(5)}`;
  }
  return String(input || '');
}

/**
 * Resolves the genuine recipient phone number for a student
 */
export function resolveStudentRecipientPhone(
  student: StudentPhoneRecord | null | undefined,
  options: { target?: 'GUARDIAN' | 'STUDENT' | 'BOTH' } = {}
): string | string[] | null {
  if (!student) return null;
  const target = options.target || 'GUARDIAN';

  const guardians = Array.isArray(student.guardians)
    ? student.guardians
    : student.guardian
    ? [student.guardian]
    : [];

  let guardianPhone: string | null = null;

  for (const g of guardians) {
    const raw = g.guardian || g;
    const candidates = [raw.fatherPhone, raw.phone, raw.motherPhone, raw.emergencyPhone];
    for (const c of candidates) {
      if (c && isValidBdPhoneNumber(c)) {
        guardianPhone = formatBdPhoneNumber(c, false);
        break;
      }
    }
    if (guardianPhone) break;
  }

  let studentPhone: string | null = null;
  const rawStudentCandidates = [
    student.user?.phone,
    student.phone,
    student.emergencyPhone,
  ];
  for (const c of rawStudentCandidates) {
    if (c && isValidBdPhoneNumber(c)) {
      studentPhone = formatBdPhoneNumber(c, false);
      break;
    }
  }

  if (target === 'BOTH') {
    const numbers: string[] = [];
    if (guardianPhone) numbers.push(guardianPhone);
    if (studentPhone && studentPhone !== guardianPhone) numbers.push(studentPhone);
    return numbers;
  }

  if (target === 'STUDENT') {
    return studentPhone || guardianPhone || null;
  }

  return guardianPhone || studentPhone || null;
}

/**
 * Extracts complete verified recipient profile for notifications
 */
export function extractRecipientDetails(student: StudentPhoneRecord | null | undefined) {
  if (!student) {
    return {
      guardianPhone: null,
      guardianPhoneE164: null,
      guardianName: 'অভিভাবক',
      studentPhone: null,
      studentPhoneE164: null,
      primaryPhoneE164: null,
      studentName: 'শিক্ষার্থী',
      className: '—',
      rollNumber: '—',
    };
  }

  const guardians = Array.isArray(student.guardians)
    ? student.guardians
    : student.guardian
    ? [student.guardian]
    : [];

  let guardianName: string | null = null;
  let guardianPhone: string | null = null;

  for (const g of guardians) {
    const raw = g.guardian || g;
    guardianName =
      raw.fatherNameBn ||
      raw.fatherName ||
      raw.motherNameBn ||
      raw.motherName ||
      raw.name ||
      guardianName;
    const candidates = [raw.fatherPhone, raw.phone, raw.motherPhone];
    for (const c of candidates) {
      if (c && isValidBdPhoneNumber(c)) {
        guardianPhone = formatBdPhoneNumber(c, false);
        break;
      }
    }
    if (guardianPhone) break;
  }

  const studentName = student.user?.fullNameBn || student.user?.fullName || student.fullName || 'শিক্ষার্থী';
  const enrollment = student.enrollments?.[0];
  const className =
    enrollment?.academicClass?.nameBn ||
    enrollment?.academicClass?.name ||
    enrollment?.className ||
    '—';
  const rollNumber = enrollment?.rollNumber || '—';

  let studentPhone: string | null = null;
  const rawStudentCandidates = [student.user?.phone, student.phone, student.emergencyPhone];
  for (const c of rawStudentCandidates) {
    if (c && isValidBdPhoneNumber(c)) {
      studentPhone = formatBdPhoneNumber(c, false);
      break;
    }
  }

  return {
    guardianName: guardianName || 'অভিভাবক',
    guardianPhone: guardianPhone ? formatLocalBdDisplay(guardianPhone) : null,
    guardianPhoneE164: guardianPhone,
    studentPhone: studentPhone ? formatLocalBdDisplay(studentPhone) : null,
    studentPhoneE164: studentPhone,
    primaryPhoneE164: guardianPhone || studentPhone || null,
    studentName,
    className,
    rollNumber,
  };
}
