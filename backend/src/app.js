'use strict';

/**
 * Express application factory (no network listening here - see server.js).
 * Express 5 forwards rejected promises from async handlers to the error
 * handler automatically, so controllers can simply `throw`.
 */

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const config = require('./config');

const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const announcementRoutes = require('./routes/announcements.routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy); // behind Nginx / Kubernetes Service

  app.use(helmet());
  // Only needed when the frontend is NOT served through the same Nginx proxy.
  if (config.corsOrigins.length > 0) app.use(cors({ origin: config.corsOrigins }));
  if (config.env !== 'test') app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/announcements', announcementRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
