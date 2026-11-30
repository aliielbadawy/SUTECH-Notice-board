'use strict';

/**
 * Centralised configuration.
 *
 * All settings come from environment variables so that the exact same code
 * runs on a VM, in Docker, in Kubernetes and in the hybrid deployment - only
 * the environment changes. Configuration is validated once at startup and the
 * process refuses to start with an insecure or incomplete configuration.
 */

require('dotenv').config();

const errors = [];

function readString(name, defaultValue = '') {
  const value = process.env[name];
  return value === undefined || value.trim() === '' ? defaultValue : value.trim();
}

function readRequired(name) {
  const value = readString(name);
  if (!value) errors.push(`${name} is required`);
  return value;
}

function readInt(name, defaultValue, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = readString(name);
  if (!raw) return defaultValue;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    errors.push(`${name} must be an integer between ${min} and ${max}`);
    return defaultValue;
  }
  return value;
}

function readBool(name, defaultValue) {
  const raw = readString(name).toLowerCase();
  if (!raw) return defaultValue;
  if (['true', '1', 'yes'].includes(raw)) return true;
  if (['false', '0', 'no'].includes(raw)) return false;
  errors.push(`${name} must be true or false`);
  return defaultValue;
}

// --- JWT secret -------------------------------------------------------------
const jwtSecret = readRequired('JWT_SECRET');
if (jwtSecret && jwtSecret.length < 32) {
  errors.push('JWT_SECRET must be at least 32 characters long');
}
if (/replace-with|change-me|changeme/i.test(jwtSecret)) {
  errors.push('JWT_SECRET still contains a placeholder value - generate a real secret');
}

// --- Demo seeding -----------------------------------------------------------
const seedEnabled = readBool('SEED_DEMO_DATA', false);
const seed = {
  enabled: seedEnabled,
  instructor: {
    fullName: readString('SEED_INSTRUCTOR_NAME', 'Demo Instructor'),
    email: readString('SEED_INSTRUCTOR_EMAIL', 'demo.instructor@example.com').toLowerCase(),
    password: readString('SEED_INSTRUCTOR_PASSWORD'),
    role: 'instructor',
  },
  student: {
    fullName: readString('SEED_STUDENT_NAME', 'Demo Student'),
    email: readString('SEED_STUDENT_EMAIL', 'demo.student@example.com').toLowerCase(),
    password: readString('SEED_STUDENT_PASSWORD'),
    role: 'student',
  },
};
if (seedEnabled) {
  for (const key of ['instructor', 'student']) {
    const envName = `SEED_${key.toUpperCase()}_PASSWORD`;
    if (!seed[key].password) errors.push(`${envName} is required when SEED_DEMO_DATA=true`);
    else if (seed[key].password.length < 8) errors.push(`${envName} must be at least 8 characters`);
  }
}

// --- Trust proxy ------------------------------------------------------------
// Accepts a hop count ("1"), "true"/"false", or an Express trust-proxy string.
function parseTrustProxy(raw) {
  if (raw === '') return 1;
  if (/^\d+$/.test(raw)) return Number(raw);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
}

const config = {
  env: readString('NODE_ENV', 'development'),
  host: readString('HOST', '0.0.0.0'),
  port: readInt('PORT', 3000, { min: 1, max: 65535 }),
  trustProxy: parseTrustProxy(readString('TRUST_PROXY')),
  corsOrigins: readString('CORS_ORIGIN')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),

  db: {
    host: readString('DB_HOST', 'localhost'),
    port: readInt('DB_PORT', 5432, { min: 1, max: 65535 }),
    database: readString('DB_NAME', 'sutech_notice_board'),
    user: readString('DB_USER', 'sutech_app'),
    password: readRequired('DB_PASSWORD'),
    poolMax: readInt('DB_POOL_MAX', 10, { min: 1, max: 100 }),
    connectRetries: readInt('DB_CONNECT_RETRIES', 10, { min: 1, max: 1000 }),
    connectRetryDelayMs: readInt('DB_CONNECT_RETRY_DELAY_MS', 3000, { min: 100, max: 600000 }),
  },

  auth: {
    jwtSecret,
    jwtExpiresIn: readString('JWT_EXPIRES_IN', '8h'),
    jwtIssuer: 'sutech-course-notice-board',
    bcryptRounds: readInt('BCRYPT_ROUNDS', 10, { min: 8, max: 15 }),
  },

  seed,
};

if (errors.length > 0) {
  throw new Error(`Invalid configuration:\n  - ${errors.join('\n  - ')}`);
}

module.exports = Object.freeze(config);
