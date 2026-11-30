/**
 * Role-Based Access Control (RBAC) Middleware
 */

const { USER_ROLES } = require('../config/constants');

/**
 * Restricts access to specified roles
 * @param {Array<string>} allowedRoles
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }
      return res.redirect('/auth/login');
    }

    // Super Admin has universal access
    if (req.user.role === USER_ROLES.SUPER_ADMIN) {
      return next();
    }

    if (!allowedRoles.includes(req.user.role)) {
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(403).json({ success: false, message: 'Insufficient role permissions' });
      }
      return res.status(403).render('errors/403', {
        title: 'Access Forbidden',
        message: 'You do not have the necessary permissions to view this resource.',
      });
    }

    next();
  };
}

module.exports = {
  requireRole,
};
