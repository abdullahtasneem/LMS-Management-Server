/**
 * Authentication Middleware
 * Manages user sessions, JWT verification, and populates req.user.
 */

const jwt = require('jsonwebtoken');
const userRepository = require('../repositories/user.repository');
const logger = require('../utils/logger');

async function authMiddleware(req, res, next) {
  try {
    // 1. Check session or JWT token from cookie or Authorization header
    let token = req.cookies?.rizex_token;
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    if (!token && req.session?.user) {
      req.user = req.session.user;
      res.locals.currentUser = req.session.user;
      return next();
    }

    if (!token) {
      // Default to guest / simulated logged-in admin for initial preview if session not yet set
      req.user = null;
      res.locals.currentUser = null;
      return next();
    }

    const secret = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
    const decoded = jwt.verify(token, secret);

    const user = await userRepository.findById(decoded.userId);
    if (!user || user.status !== 'ACTIVE') {
      req.user = null;
      res.locals.currentUser = null;
      return next();
    }

    // Verify tenant isolation (a user cannot access another tenant's subdomain unless superadmin)
    if (req.tenantId && user.tenantId && user.tenantId !== req.tenantId && user.role !== 'SUPER_ADMIN') {
      logger.warn(`Tenant boundary violation attempt: User ${user.id} tried accessing tenant ${req.tenantId}`);
      req.user = null;
      res.locals.currentUser = null;
      return res.status(403).render('errors/403', {
        title: 'Access Denied',
        message: 'You are not authorized to access this institution portal.',
      });
    }

    req.user = user;
    res.locals.currentUser = user;
    next();
  } catch (error) {
    logger.debug('Auth token verification skipped or expired:', error.message);
    req.user = null;
    res.locals.currentUser = null;
    next();
  }
}

/**
 * Requires an authenticated user session
 */
function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    return res.redirect('/auth/login');
  }
  next();
}

module.exports = {
  authMiddleware,
  requireAuth,
};
