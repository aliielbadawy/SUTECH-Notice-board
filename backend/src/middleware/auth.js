'use strict';

/**
 * JWT authentication middleware (stateless).
 *
 * Expects:  Authorization: Bearer <token>
 * On success sets req.user = { id, role, name }.
 * No server-side session is stored, so any backend replica can verify any
 * request - this is what allows horizontal scaling in Kubernetes.
 */

const jwt = require('jsonwebtoken');
const config = require('../config');
const HttpError = require('../utils/httpError');

function authenticate(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'Authentication required.'));
  }

  try {
    const payload = jwt.verify(token, config.auth.jwtSecret, {
      algorithms: ['HS256'],
      issuer: config.auth.jwtIssuer,
    });
    req.user = { id: Number(payload.sub), role: payload.role, name: payload.name };
    return next();
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Invalid token.';
    return next(new HttpError(401, message));
  }
}

module.exports = authenticate;
