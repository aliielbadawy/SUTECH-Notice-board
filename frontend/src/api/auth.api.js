/**
 * Authentication endpoints (see backend/README.md -> "Authentication").
 *
 *   POST /api/auth/login  { email, password } -> { token, user }
 *   GET  /api/auth/me                         -> { user }
 *
 * user = { id, fullName, email, role: "instructor" | "student" }
 */

import { apiRequest } from './client';

export function login(email, password) {
  return apiRequest('/auth/login', { method: 'POST', body: { email, password }, auth: false });
}

export async function fetchCurrentUser(signal) {
  const { user } = await apiRequest('/auth/me', { signal });
  return user;
}
