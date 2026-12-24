/**
 * Centralized Error Handling Middlewares
 * Provides structured JSON responses for API endpoints and accessible
 * bilingual error pages for standard web navigation.
 */

import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';

function isApiRequest(req: Request): boolean {
  if (req.xhr) return true;
  if (req.path.startsWith('/api/')) return true;
  const accept = req.headers.accept || '';
  if (accept.includes('application/json') && !accept.includes('text/html')) return true;
  return false;
}

export function notFoundHandler(req: Request, res: Response, _next: NextFunction) {
  if (isApiRequest(req)) {
    return res.status(404).json({
      success: false,
      message: 'API endpoint not found',
      path: req.originalUrl,
    });
  }

  return res.status(404).render('errors/404', {
    layout: false,
    title: 'পেজটি পাওয়া যায়নি (404 Not Found)',
    subdomain: req.tenant?.subdomain || '',
    message: 'আপনি যে ঠিকানা খুঁজছেন তা বিদ্যমান নেই অথবা সরানো হয়েছে।',
  });
}

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  logger.error('Unhandled Application Error:', err);

  const statusCode = err?.status || err?.statusCode || 500;
  const isDev = process.env.NODE_ENV !== 'production';

  if (isApiRequest(req)) {
    return res.status(statusCode).json({
      success: false,
      message: err?.message || 'Internal Server Error',
      stack: isDev ? err?.stack : undefined,
    });
  }

  return res.status(statusCode).render('errors/500', {
    layout: false,
    title: 'সার্ভার সমস্যা (500 Internal Error)',
    message:
      err?.message ||
      'অনুরোধটি সম্পন্ন করার সময় একটি অপ্রত্যাশিত সমস্যা হয়েছে। আমাদের টেকনিক্যাল টিমকে অবহিত করা হয়েছে।',
    error: err,
    statusCode,
    stack: isDev ? err?.stack : null,
  });
}
