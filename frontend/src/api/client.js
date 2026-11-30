/**
 * Reusable REST client for the SUTech backend.
 *
 * - Always calls RELATIVE URLs under /api (proxied by Vite in development and
 *   by Nginx in every deployment model), so no backend host is hard-coded.
 * - Attaches the JWT as `Authorization: Bearer <token>`.
 * - Converts the backend error shape `{ error: { message, details } }` into an
 *   ApiError with `status`, `message` and per-field `details`.
 * - Reports 401 responses on authenticated requests to the auth layer
 *   (expired / invalid token -> automatic sign-out).
 */

import { tokenStorage } from './tokenStorage';

const API_BASE = '/api';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 = network failure
    this.details = details ?? null;
  }
}

let unauthorizedHandler = null;

/** Registered by AuthContext; called when an authenticated request gets 401. */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

const FALLBACK_MESSAGES = {
  400: 'The request was not valid.',
  401: 'Please sign in to continue.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested item could not be found.',
  413: 'The submitted content is too large.',
  500: 'The server encountered an error. Please try again later.',
  502: 'The service is temporarily unavailable. Please try again shortly.',
  503: 'The service is temporarily unavailable. Please try again shortly.',
};

function buildUrl(path, query) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ''}`;
}

function abortError() {
  return new DOMException('The request was aborted.', 'AbortError');
}

/**
 * @param {string} path      Path below /api, e.g. "/announcements"
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {object} [options.body]   JSON body
 * @param {object} [options.query]  Query-string parameters (empty values skipped)
 * @param {AbortSignal} [options.signal]
 * @param {boolean} [options.auth=true] Attach the stored token
 * @returns {Promise<any>} Parsed JSON, or null for 204 responses
 */
export async function apiRequest(path, { method = 'GET', body, query, signal, auth = true } = {}) {
  const token = auth ? tokenStorage.get() : null;
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(0, 'Unable to reach the server. Please check your connection and try again.');
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (signal?.aborted) throw abortError();

  if (!response.ok) {
    const error = new ApiError(
      response.status,
      data?.error?.message || FALLBACK_MESSAGES[response.status] || `Request failed (HTTP ${response.status}).`,
      data?.error?.details,
    );
    if (response.status === 401 && token && unauthorizedHandler) unauthorizedHandler(error);
    throw error;
  }

  return data;
}
