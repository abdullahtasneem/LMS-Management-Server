/**
 * Bangladeshi Phone Number Formatter & Validator
 * Standardizes any local or raw phone format (e.g., 01712-345678, +8801712345678,
 * 1712345678, 01819 000 001, ০১৭১২-০০০০০১) into standard international
 * E.164 format: 8801XXXXXXXXX (13 digits) or +8801XXXXXXXXX.
 */

const BANGLA_TO_ENG = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

/**
 * Normalizes any Bangladeshi phone input into international format.
 * @param {string|number} input Raw phone string
 * @param {boolean} [includePlus=false] Whether to prefix with '+'
 * @returns {string} Clean formatted number (e.g. "8801712000001")
 */
function formatBdPhoneNumber(input, includePlus = false) {
  if (!input) return '';

  let str = String(input).trim();

  // Convert any Bengali numerals to English digits
  str = str.replace(/[০-৯]/g, (char) => BANGLA_TO_ENG[char] || char);

  // Strip all non-digit characters
  let digits = str.replace(/[^0-9]/g, '');

  if (!digits) return '';

  // Case 1: Already starts with 8801 (e.g. 8801712000001 or +8801712000001)
  if (digits.startsWith('8801')) {
    digits = digits.slice(0, 13);
  }
  // Case 2: Starts with local 01 (e.g. 01712000001) -> prepend 88
  else if (digits.startsWith('01')) {
    digits = '88' + digits.slice(0, 11);
  }
  // Case 3: Starts with 1 without leading 0 (e.g. 1712000001, 10 digits) -> prepend 880
  else if (digits.startsWith('1') && digits.length === 10) {
    digits = '880' + digits;
  }
  // Case 4: Starts with 88 without 0 (e.g. 881712000001) -> insert 0
  else if (digits.startsWith('881') && digits.length === 12) {
    digits = '880' + digits.slice(2);
  }

  if (includePlus) {
    return '+' + digits;
  }
  return digits;
}

/**
 * Validates whether the given string represents a valid Bangladeshi mobile number.
 * Valid operators: 013, 014, 015, 016, 017, 018, 019.
 * @param {string|number} input
 * @returns {boolean}
 */
function isValidBdPhoneNumber(input) {
  if (!input) return false;
  const formatted = formatBdPhoneNumber(input, false);
  // Must be exactly 13 digits starting with 8801 followed by 3-9 and 8 more digits
  return /^8801[3-9]\d{8}$/.test(formatted);
}

/**
 * Formats for display in local Bangladesh format: 01XXX-XXXXXX
 * @param {string|number} input
 * @returns {string} e.g. "01712-000001"
 */
function formatLocalBdDisplay(input) {
  const formatted = formatBdPhoneNumber(input, false);
  if (formatted.length === 13 && formatted.startsWith('880')) {
    const local = formatted.slice(2); // "01712000001"
    return `${local.slice(0, 5)}-${local.slice(5)}`;
  }
  return String(input || '');
}

/**
 * Resolves the genuine recipient phone number for a student
 * Priority: Linked Guardian phone -> Student phone -> null (NO hardcoded fallback)
 * @param {Object} student - Student record with guardians and user relations
 * @param {Object} [options]
 * @param {'GUARDIAN'|'STUDENT'|'BOTH'} [options.target='GUARDIAN']
 * @returns {string|string[]|null} E.164 formatted number e.g. "8801819000001" or null
 */
function resolveStudentRecipientPhone(student, options = {}) {
  if (!student) return null;
  const target = options.target || 'GUARDIAN';

  // 1. Extract Guardian phone numbers
  const guardians = Array.isArray(student.guardians)
    ? student.guardians
    : (student.guardian ? [student.guardian] : []);

  let guardianPhone = null;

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

  // 2. Extract Student direct phone
  let studentPhone = null;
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

  // 3. Apply target priority logic
  if (target === 'BOTH') {
    const numbers = [];
    if (guardianPhone) numbers.push(guardianPhone);
    if (studentPhone && studentPhone !== guardianPhone) numbers.push(studentPhone);
    return numbers;
  }

  if (target === 'STUDENT') {
    return studentPhone || guardianPhone || null;
  }

  // Default: GUARDIAN first, falling back to student phone only if guardian phone is missing
  return guardianPhone || studentPhone || null;
}

/**
 * Extracts complete verified recipient profile for notifications
 * @param {Object} student
 * @returns {Object}
 */
function extractRecipientDetails(student) {
  if (!student) {
    return {
      guardianPhone: null,
      guardianPhoneE164: null,
      guardianName: 'অভিভাবক',
      studentPhone: null,
      studentName: 'শিক্ষার্থী',
      className: '—',
      rollNumber: '—',
    };
  }

  const guardians = Array.isArray(student.guardians)
    ? student.guardians
    : (student.guardian ? [student.guardian] : []);

  let guardianName = null;
  let guardianPhone = null;

  for (const g of guardians) {
    const raw = g.guardian || g;
    guardianName = raw.fatherNameBn || raw.fatherName || raw.motherNameBn || raw.motherName || raw.name || guardianName;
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
  const className = enrollment?.academicClass?.nameBn || enrollment?.academicClass?.name || enrollment?.className || '—';
  const rollNumber = enrollment?.rollNumber || '—';

  let studentPhone = null;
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

module.exports = {
  formatBdPhoneNumber,
  isValidBdPhoneNumber,
  formatLocalBdDisplay,
  resolveStudentRecipientPhone,
  extractRecipientDetails,
};
