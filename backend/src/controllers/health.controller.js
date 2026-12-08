'use strict';

const os = require('os');
const db = require('../db/pool');

/**
 * GET /api/health - liveness. Does not touch the database, so a slow DB never
 * causes Kubernetes to restart healthy pods. `instance` shows which replica
 * answered (useful when demonstrating load balancing across replicas).
 */
function liveness(_req, res) {
  res.json({
    status: 'ok',
    service: 'sutech-notice-board-backend',
    instance: os.hostname(),
    uptimeSeconds: Math.round(process.uptime()),
  });
}

/** GET /api/health/db - readiness: verifies the application <-> database link. */
async function readiness(_req, res) {
  const started = Date.now();
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'reachable', latencyMs: Date.now() - started, instance: os.hostname() });
  } catch (err) {
    console.error('[health] database check failed:', err.message);
    res.status(503).json({ status: 'error', database: 'unreachable', instance: os.hostname() });
  }
}

module.exports = { liveness, readiness };
