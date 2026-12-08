'use strict';

/**
 * Input validation for authentication requests.
 * Returns { value, errors } where `errors` is null when the input is valid.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLogin(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = {};

  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!email) errors.email = 'Email is required.';
  else if (email.length > 255 || !EMAIL_PATTERN.test(email)) errors.email = 'Email is not valid.';

  if (!password) errors.password = 'Password is required.';
  else if (password.length > 200) errors.password = 'Password is too long.';

  return {
    value: { email, password },
    errors: Object.keys(errors).length > 0 ? errors : null,
  };
}

module.exports = { validateLogin };
