/**
 * Bilingual Localization (EN / BN) Middleware
 * Single Source of Truth for server-side & client-side i18n.
 */

import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { toBanglaNumber, formatCurrency, formatDate } from '../utils/helpers';

const enPath = path.join(__dirname, '../locales/en.json');
const bnPath = path.join(__dirname, '../locales/bn.json');

interface LocaleMap {
  en: Record<string, any>;
  bn: Record<string, any>;
  [key: string]: Record<string, any>;
}

function loadLocales(): LocaleMap {
  return {
    en: JSON.parse(fs.readFileSync(enPath, 'utf-8')),
    bn: JSON.parse(fs.readFileSync(bnPath, 'utf-8')),
  };
}

let locales: LocaleMap = loadLocales();

function getLocales(): LocaleMap {
  if (process.env.NODE_ENV !== 'production') {
    try {
      locales = loadLocales();
    } catch {
      // ignore reload errors in dev
    }
  }
  return locales;
}

export function translate(
  locale: string,
  key: string,
  paramsOrFallback: Record<string, any> | string = {}
): any {
  const allLocales = getLocales();
  const dict = allLocales[locale] || allLocales.bn;
  const fallbackDict = allLocales.en;

  const keys = String(key || '').split('.');
  let result: any = dict;

  for (const k of keys) {
    if (result && typeof result === 'object' && k in result) {
      result = result[k];
    } else {
      result = null;
      break;
    }
  }

  if (result === null || result === undefined) {
    let fallbackResult: any = fallbackDict;
    for (const k of keys) {
      if (fallbackResult && typeof fallbackResult === 'object' && k in fallbackResult) {
        fallbackResult = fallbackResult[k];
      } else {
        fallbackResult = null;
        break;
      }
    }
    if (fallbackResult !== null && fallbackResult !== undefined) {
      result = fallbackResult;
    } else if (typeof paramsOrFallback === 'string') {
      result = paramsOrFallback;
    } else {
      result = key;
    }
  }

  const params =
    typeof paramsOrFallback === 'object' && paramsOrFallback !== null
      ? paramsOrFallback
      : {};
  if (typeof result === 'string') {
    return result.replace(/\{(\w+)\}/g, (_m, match) => {
      const val = params[match];
      if (val !== undefined) {
        return locale === 'bn' && typeof val === 'number'
          ? toBanglaNumber(val)
          : String(val);
      }
      return `{${match}}`;
    });
  }

  return result;
}

export function getClientI18n(locale: string) {
  const allLocales = getLocales();
  const dict = allLocales[locale] || allLocales.bn;
  return {
    lang: locale,
    common: dict.common || {},
    topbar: dict.topbar || {},
    dashboard: dict.dashboard || {},
    errors: dict.errors || {},
    validation: dict.validation || {},
    charts: dict.charts || {},
    modals: dict.modals || {},
    notifications: dict.notifications || {},
  };
}

function i18nMiddleware(req: Request, res: Response, next: NextFunction): void {
  let currentLocale =
    (req.query.lang as string | undefined) ||
    req.cookies?.rizex_locale ||
    req.cookies?.rizex_lang ||
    req.session?.locale ||
    req.session?.user?.preferredLanguage;

  if (req.query.lang && (req.query.lang === 'bn' || req.query.lang === 'en')) {
    currentLocale = req.query.lang;
    res.cookie('rizex_locale', currentLocale, {
      maxAge: 365 * 24 * 60 * 60 * 1000,
      httpOnly: false,
      sameSite: 'lax',
    });
    res.cookie('rizex_lang', currentLocale, {
      maxAge: 365 * 24 * 60 * 60 * 1000,
      httpOnly: false,
      sameSite: 'lax',
    });
    if (req.session) {
      req.session.locale = currentLocale;
      if (req.session.user) req.session.user.preferredLanguage = currentLocale;
    }
  }

  if (currentLocale !== 'bn' && currentLocale !== 'en') {
    currentLocale = req.tenant?.localeDefault || process.env.DEFAULT_LOCALE || 'bn';
  }

  req.locale = currentLocale;
  req.lang = currentLocale;
  res.locals.locale = currentLocale;
  res.locals.lang = currentLocale;
  res.locals.isBn = currentLocale === 'bn';

  res.locals.__ = (key: string, paramsOrFallback: Record<string, any> | string = {}) =>
    translate(currentLocale as string, key, paramsOrFallback);
  res.locals.t = res.locals.__;
  res.locals.clientI18n = getClientI18n(currentLocale);
  res.locals.toBanglaNumber = toBanglaNumber;
  res.locals.formatNumber = (val: unknown) =>
    currentLocale === 'bn' ? toBanglaNumber(val as any) : String(val ?? '');
  res.locals.formatCurrency = (amount: number | string) =>
    formatCurrency(amount, currentLocale);
  res.locals.formatDate = (date: Date | string | number) =>
    formatDate(date, currentLocale);

  next();
}

i18nMiddleware.translate = translate;
i18nMiddleware.getClientI18n = getClientI18n;

export default i18nMiddleware;
