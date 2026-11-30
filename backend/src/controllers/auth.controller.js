'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const HttpError = require('../utils/httpError');
const users = require('../services/user.service');
const { validateLogin } = require('../validators/auth.validator');

// Compared against when the email does not exist, so a login attempt takes the
// same time whether or not the account exists (prevents user enumeration).
const DUMMY_HASH = bcrypt.hashSync('sutech-timing-equaliser', config.auth.bcryptRounds);

function signToken(user) {
  return jwt.sign({ role: user.role, name: user.full_name }, config.auth.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user.id),
    issuer: config.auth.jwtIssuer,
    expiresIn: config.auth.jwtExpiresIn,
  });
}

/** POST /api/auth/login */
async function login(req, res) {
  const { value, errors } = validateLogin(req.body);
  if (errors) throw new HttpError(400, 'Validation failed.', errors);

  const user = await users.findByEmailWithHash(value.email);
  const passwordOk = await bcrypt.compare(value.password, user ? user.password_hash : DUMMY_HASH);

  if (!user || !passwordOk) throw new HttpError(401, 'Invalid email or password.');

  res.json({ token: signToken(user), user: users.toPublicUser(user) });
}

/** GET /api/auth/me */
async function me(req, res) {
  const user = await users.findById(req.user.id);
  if (!user) throw new HttpError(401, 'Account no longer exists.');
  res.json({ user });
}

module.exports = { login, me };
