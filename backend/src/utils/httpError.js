'use strict';

/**
 * An error carrying an HTTP status code. Thrown by controllers/middleware and
 * converted into a JSON response by the central error handler.
 */
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}

module.exports = HttpError;
