'use strict';

/**
 * PostgreSQL connection pool (one per backend process / replica).
 */

const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  max: config.db.poolMax,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// An idle client can error if the DB restarts; log it instead of crashing.
pool.on('error', (err) => {
  console.error('[db] unexpected error on idle client:', err.message);
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Wait until PostgreSQL accepts connections. The database may start after the
 * backend (Docker Compose, Kubernetes, or a VM over the network in hybrid mode).
 */
async function waitForDatabase({
  retries = config.db.connectRetries,
  delayMs = config.db.connectRetryDelayMs,
} = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await pool.query('SELECT 1');
      console.log(`[db] connected to ${config.db.host}:${config.db.port}/${config.db.database}`);
      return;
    } catch (err) {
      if (attempt >= retries) {
        throw new Error(`database unreachable after ${attempt} attempts: ${err.message}`);
      }
      console.warn(
        `[db] not reachable (attempt ${attempt}/${retries}): ${err.message} - retrying in ${delayMs} ms`,
      );
      await sleep(delayMs);
    }
  }
}

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  waitForDatabase,
};
