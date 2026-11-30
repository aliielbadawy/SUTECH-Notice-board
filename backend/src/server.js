'use strict';

/**
 * Entry point.
 *
 * Startup order:
 *   1. Load and validate configuration (fail fast on missing secrets).
 *   2. Wait for PostgreSQL (retries - the DB may start later than the API).
 *   3. Create schema / seed demo data (advisory-locked, replica-safe).
 *   4. Start listening. Readiness probes only succeed after this point.
 *
 * SIGTERM/SIGINT trigger a graceful shutdown (Kubernetes sends SIGTERM when it
 * scales down or replaces a pod).
 */

let config;
try {
  config = require('./config');
} catch (err) {
  console.error(`[startup] ${err.message}`);
  process.exit(1);
}

const { pool, waitForDatabase } = require('./db/pool');
const { initializeDatabase } = require('./db/init');
const { createApp } = require('./app');

const SHUTDOWN_TIMEOUT_MS = 10000;

async function start() {
  await waitForDatabase();
  await initializeDatabase();

  const app = createApp();
  const server = app.listen(config.port, config.host, () => {
    console.log(`[server] SUTech Course Notice Board API listening on http://${config.host}:${config.port}`);
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] ${signal} received - shutting down gracefully`);

    setTimeout(() => {
      console.error('[server] forced shutdown after timeout');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();

    server.close(async () => {
      await pool.end().catch(() => {});
      console.log('[server] closed');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error(`[startup] ${err.message}`);
  process.exit(1);
});
