'use strict';

/**
 * Data access for users.
 */

const db = require('../db/pool');

/** Public representation - never exposes the password hash. */
function toPublicUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
  };
}

/** Includes password_hash - for authentication only. */
async function findByEmailWithHash(email) {
  const { rows } = await db.query(
    'SELECT id, full_name, email, role, password_hash FROM users WHERE email = $1',
    [email],
  );
  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await db.query('SELECT id, full_name, email, role FROM users WHERE id = $1', [id]);
  return rows[0] ? toPublicUser(rows[0]) : null;
}

module.exports = { toPublicUser, findByEmailWithHash, findById };
