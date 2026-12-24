/**
 * Helper utilities for formatting, Bangla numerals, and text processing
 */

const BANGLA_NUMBERS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/**
 * Converts English digits (0-9) to Bangla digits (০-৯)
 */
export function toBanglaNumber(input: number | string | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[0-9]/g, (digit) => BANGLA_NUMBERS[parseInt(digit, 10)]);
}

/**
 * Formats a currency amount in BDT with proper locale symbol (৳)
 */
export function formatCurrency(amount: number | string | null | undefined, locale: 'bn' | 'en' | string = 'bn'): string {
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
 */
export function formatDate(dateInput: Date | string | number | null | undefined, locale: 'bn' | 'en' | string = 'bn'): string {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '-';

  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };
  return date.toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', options);
}
