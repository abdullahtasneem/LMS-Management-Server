/**
 * Bilingual Localization (EN / BN) Middleware
 * Provides instant language switching, fallback, and view helper functions.
 */

const fs = require('fs');
const path = require('path');
const { toBanglaNumber, formatCurrency, formatDate } = require('../utils/helpers');

// Load locales into memory for fast lookup
const locales = {
  en: JSON.parse(fs.readFileSync(path.join(__dirname, '../locales/en.json'), 'utf-8')),
  bn: JSON.parse(fs.readFileSync(path.join(__dirname, '../locales/bn.json'), 'utf-8')),
};

/**
 * Deep key lookup in dictionary (e.g. 'nav.academic' -> locales[lang].nav.academic)
 */
function translate(locale, key, params = {}) {
  const dict = locales[locale] || locales.bn;
  const fallbackDict = locales.en;

  const keys = key.split('.');
  let result = dict;

  for (const k of keys) {
    if (result && typeof result === 'object' && k in result) {
      result = result[k];
    } else {
      result = null;
      break;
    }
  }

  // Fallback to English if translation is missing in primary locale
  if (result === null || result === undefined) {
    let fallbackResult = fallbackDict;
    for (const k of keys) {
      if (fallbackResult && typeof fallbackResult === 'object' && k in fallbackResult) {
        fallbackResult = fallbackResult[k];
      } else {
        fallbackResult = null;
        break;
      }
    }
    result = fallbackResult !== null ? fallbackResult : key;
  }

  // String interpolation for placeholders e.g. {count}
  if (typeof result === 'string') {
    return result.replace(/\{(\w+)\}/g, (_, match) => {
      const val = params[match];
      if (val !== undefined) {
        return locale === 'bn' && typeof val === 'number' ? toBanglaNumber(val) : val;
      }
      return `{${match}}`;
    });
  }

  return result;
}

function i18nMiddleware(req, res, next) {
  // 1. Language Resolution priority: Query param -> Cookie -> Tenant Default -> Global Default ('bn')
  let currentLocale = req.query.lang || req.cookies?.rizex_locale;

  if (req.query.lang && (req.query.lang === 'bn' || req.query.lang === 'en')) {
    currentLocale = req.query.lang;
    res.cookie('rizex_locale', currentLocale, {
      maxAge: 365 * 24 * 60 * 60 * 1000, // 1 year
      httpOnly: false,
      sameSite: 'lax',
    });
  }

  if (!currentLocale || (currentLocale !== 'bn' && currentLocale !== 'en')) {
    currentLocale = req.tenant?.localeDefault || process.env.DEFAULT_LOCALE || 'bn';
  }

  req.locale = currentLocale;
  res.locals.locale = currentLocale;

  // Translation helper functions in all EJS views
  res.locals.__ = (key, params = {}) => translate(currentLocale, key, params);
  res.locals.t = res.locals.__;
  res.locals.toBanglaNumber = toBanglaNumber;
  res.locals.formatCurrency = (amount) => formatCurrency(amount, currentLocale);
  res.locals.formatDate = (date) => formatDate(date, currentLocale);

  next();
}

module.exports = i18nMiddleware;
