'use strict';

/**
 * Database initialisation and demo seeding - safe for concurrent replicas.
 *
 * When Kubernetes starts 2 (or 4) backend replicas at once, each one runs this
 * code. Concurrency safety is guaranteed by two mechanisms:
 *
 *  1. pg_advisory_xact_lock(): every replica opens a transaction and takes the
 *     same cluster-wide advisory lock. Only one replica at a time can create
 *     tables / seed; the others wait, then find everything already done
 *     (CREATE ... IF NOT EXISTS). The lock is released automatically on
 *     COMMIT or ROLLBACK, even if the process crashes.
 *  2. INSERT ... ON CONFLICT (email) DO NOTHING: user seeding is idempotent at
 *     the row level as well, independent of the lock.
 *
 * Sample announcements are inserted only in the same transaction in which the
 * demo instructor is created for the first time, so restarts never duplicate
 * them and deleted samples never reappear.
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const config = require('../config');
const { pool } = require('./pool');

// Arbitrary application-specific 64-bit key identifying the "schema init" lock.
const INIT_LOCK_KEY = 3220001;

const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

const SAMPLE_ANNOUNCEMENTS = [
  {
    title: 'Welcome to CET322 - Introduction to Cloud Computing',
    description:
      'This is a demo announcement created automatically for local development. ' +
      'Instructors publish course announcements here and students can read them on the SUTech Course Notice Board.',
    courseCode: 'CET322',
    courseName: 'Introduction to Cloud Computing',
    priority: 'important',
    publish: true,
  },
  {
    title: 'Draft: project milestone reminder',
    description:
      'This is a demo draft announcement. It is visible only to its instructor until it is published.',
    courseCode: 'CET322',
    courseName: 'Introduction to Cloud Computing',
    priority: 'normal',
    publish: false,
  },
];

async function insertUserIfMissing(client, user, passwordHash) {
  const { rows } = await client.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [user.fullName, user.email, passwordHash, user.role],
  );
  return rows.length > 0 ? rows[0].id : null; // id only when newly created
}

async function seedDemoData(client, hashes) {
  const instructorId = await insertUserIfMissing(client, config.seed.instructor, hashes.instructor);
  const studentId = await insertUserIfMissing(client, config.seed.student, hashes.student);

  if (instructorId) console.log(`[db] seeded demo instructor <${config.seed.instructor.email}>`);
  if (studentId) console.log(`[db] seeded demo student <${config.seed.student.email}>`);

  if (instructorId) {
    for (const a of SAMPLE_ANNOUNCEMENTS) {
      await client.query(
        `INSERT INTO announcements
           (title, description, course_code, course_name, priority, is_published, published_at, instructor_id)
         VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $6 THEN NOW() END, $7)`,
        [a.title, a.description, a.courseCode, a.courseName, a.priority, a.publish, instructorId],
      );
    }
    console.log(`[db] seeded ${SAMPLE_ANNOUNCEMENTS.length} sample announcements`);
  }
}

async function initializeDatabase() {
  // Hash passwords BEFORE taking the lock so the critical section stays short.
  let hashes = null;
  if (config.seed.enabled) {
    const rounds = config.auth.bcryptRounds;
    hashes = {
      instructor: await bcrypt.hash(config.seed.instructor.password, rounds),
      student: await bcrypt.hash(config.seed.student.password, rounds),
    };
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [INIT_LOCK_KEY]);
    await client.query(schemaSql);
    if (hashes) await seedDemoData(client, hashes);
    await client.query('COMMIT');
    console.log('[db] schema ready');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw new Error(`database initialisation failed: ${err.message}`);
  } finally {
    client.release();
  }
}

module.exports = { initializeDatabase };
