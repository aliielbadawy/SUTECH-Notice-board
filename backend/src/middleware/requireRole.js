'use strict';

/**
 * Role-based authorisation guard. Must run after `authenticate`.
 *
 *   router.post('/', authenticate, requireRole('instructor'), handler)
 */

const HttpError = require('../utils/httpError');

function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, 'Authentication required.'));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new HttpError(403, 'You do not have permission to perform this action.'));
    }
    return next();
  };
}

module.exports = requireRole;
