/**
 * Helper utilities for formatting, Bangla numerals, and text processing
 */

const BANGLA_NUMBERS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/**
 * Converts English digits (0-9) to Bangla digits (০-৯)
 * @param {number|string} input
 * @returns {string}
 */
function toBanglaNumber(input) {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[0-9]/g, digit => BANGLA_NUMBERS[parseInt(digit, 10)]);
}

/**
 * Formats a currency amount in BDT with proper locale symbol (৳)
 * @param {number|string} amount
 * @param {string} locale ('bn' or 'en')
 * @returns {string}
 */
function formatCurrency(amount, locale = 'bn') {
  const numeric = Number(amount) || 0;
  const formatted = numeric.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (locale === 'bn') {
    return `৳ ${toBanglaNumber(formatted)}`;
  }
  return `৳ ${formatted}`;
}

/**
 * Formats a date object into human readable format for Bangladesh
 * @param {Date|string} dateInput
 * @param {string} locale ('bn' or 'en')
 * @returns {string}
 */
function formatDate(dateInput, locale = 'bn') {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '-';

  const options = { year: 'numeric', month: 'short', day: 'numeric' };
  const str = date.toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', options);
  return str;
}

module.exports = {
  toBanglaNumber,
  formatCurrency,
  formatDate,
};
