/**
 * Global Default-Deny RBAC Lockdown Middleware for GUARDIAN / PARENT Role
 *
 * Enforces strict read-only access for GUARDIAN/PARENT users:
 * - Denies all POST / PUT / PATCH / DELETE mutations except explicitly whitelisted
 *   guardian self-service endpoints (own-child leave request/cancel, profile/password,
 *   language/theme, notifications, own payment initiation).
 * - Denies direct GET access to admin, staff, settings, CMS, HR, accounts, academic,
 *   hifz, AI generator, and all-student directory routes with HTTP 403 Forbidden.
 * - Enforces child ownership on student-specific read routes (/students/:id/*, /examinations/marksheet/:id).
 */

const { isStudentOwnedByGuardian } = require('../services/guardianScope.service');
const logger = require('../utils/logger');

const ALLOWED_GUARDIAN_MUTATION_PATTERNS = [
  /^\/auth\/(login|logout|password|profile)(\/|$)/,
  /^\/profile(\/|$)/,
  /^\/api\/profile(\/|$)/,
  /^\/api\/(language|theme)(\/|$)/,
  /^\/notifications(\/|$)/,
  /^\/api\/notifications(\/|$)/,
  /^\/(student-leaves|admin\/student-leaves|teacher\/student-leaves)\/request$/,
  /^\/(student-leaves|admin\/student-leaves|teacher\/student-leaves)\/[^/]+\/cancel$/,
  /^\/gatepass\/leave-request$/,
  /^\/payment(\/|$)/,
  /^\/api\/payment(\/|$)/,
  /^\/(site\/)?admission\/apply$/,
];

const BLOCKED_GUARDIAN_GET_PATTERNS = [
  /^\/super-admin(\/|$)/,
  /^\/superadmin(\/|$)/,
  /^\/admin\/(students|attendance|hr|accounts|fees|settings|cms|website|documents|id-cards|notices|excel|admissions|exams|routine|syllabus|lms|staff-users|staff)(\/|$)/,
  /^\/admin\/?$/,
  /^\/settings(\/|$)/,
  /^\/academic(\/|$)/,
  /^\/hifz(\/|$)/,
  /^\/ai-generator(\/|$)/,
  /^\/accounts(\/|$)/,
  /^\/hr(\/|$)/,
  /^\/excel(\/|$)/,
  /^\/notices\/letterhead(\/|$)/,
  /^\/students\/(admission|create|export-excel)(\/|$)/,
  /^\/students\/[^/]+\/edit$/,
  /^\/students\/?$/,
  /^\/api\/students(\/|$)/,
  /^\/api\/policies(\/|$)/,
  /^\/api\/admin(\/|$)/,
  /^\/(examinations|exams)\/(settings|sessions|halls|invigilation|incidents|seat-plan|hall-sheet|marks-entry|results|tabulation|merit-list|export-excel)(\/|$)/,
  /^\/(examinations|exams)\/[^/]+\/export-excel$/,
];

function sendForbidden(req, res, message = 'অভিভাবক অ্যাকাউন্টের জন্য এই কার্যক্রম অনুমোদিত নয় (Read-Only Access)।') {
  const isApi =
    req.xhr ||
    req.path.startsWith('/api/') ||
    req.query.format === 'json' ||
    (req.headers.accept && req.headers.accept.includes('application/json') && !req.headers.accept.includes('text/html'));

  if (isApi) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message,
    });
  }

  return res.status(403).render('errors/403', {
    title: 'প্রবেশাধিকার সংরক্ষিত (Access Forbidden)',
    message,
    userRole: req.user?.role || 'GUARDIAN',
    suggestedUrl: '/guardian',
  });
}

async function guardianLockdownMiddleware(req, res, next) {
  const user = req.user;
  if (!user) return next();

  const role = String(user.role || '').toUpperCase();
  if (role !== 'GUARDIAN' && role !== 'PARENT') {
    return next();
  }

  const reqPath = (req.path || '/').replace(/\/+$/, '') || '/';
  const method = String(req.method || 'GET').toUpperCase();

  // 1. Default-Deny ALL mutations unless explicitly whitelisted
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const isAllowedMutation = ALLOWED_GUARDIAN_MUTATION_PATTERNS.some((re) => re.test(reqPath));
    if (!isAllowedMutation) {
      logger.warn(`[GuardianLockdown] Blocked ${method} ${reqPath} for user ${user.id} (${role})`);
      return sendForbidden(req, res, 'অভিভাবক অ্যাকাউন্ট থেকে কোনো তথ্য পরিবর্তন, সম্পাদনা বা মুছে ফেলা অনুমোদিত নয়।');
    }
    return next();
  }

  // 2. Block direct GET access to Admin / Staff / Settings / CMS / Finance / All-Student routes
  if (method === 'GET') {
    const isBlockedGet = BLOCKED_GUARDIAN_GET_PATTERNS.some((re) => re.test(reqPath));
    if (isBlockedGet) {
      logger.warn(`[GuardianLockdown] Blocked GET ${reqPath} for user ${user.id} (${role})`);
      return sendForbidden(req, res, 'অ্যাডমিন বা স্টাফ প্যানেলে প্রবেশের অনুমতি আপনার নেই।');
    }

    // 3. Student-specific read routes (/students/:id, /students/:id/id-card, /examinations/marksheet/:id)
    const studentMatch = reqPath.match(/^\/students\/([^/]+)(?:\/(id-card|admit-card|marksheet|testimonial))?$/);
    const marksheetMatch = reqPath.match(/^\/examinations\/marksheet\/([^/]+)$/);
    const targetStudentId = (studentMatch && studentMatch[1]) || (marksheetMatch && marksheetMatch[1]);
    if (targetStudentId) {
      const owned = await isStudentOwnedByGuardian(user, targetStudentId, req.tenant?.id);
      if (!owned) {
        logger.warn(`[GuardianLockdown] Blocked foreign student read ${reqPath} for user ${user.id}`);
        return sendForbidden(req, res, 'আপনি শুধুমাত্র আপনার নিজের সন্তানের তথ্য দেখতে পারবেন।');
      }
    }
  }

  return next();
}

module.exports = { guardianLockdownMiddleware };
