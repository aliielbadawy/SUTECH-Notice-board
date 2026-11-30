/**
 * Authentication state for the whole app.
 *
 * - Restores a saved session on load by calling GET /api/auth/me.
 * - Signs the user out automatically when:
 *     * the token's `exp` time is reached (timer),
 *     * any authenticated request returns 401 (expired / invalid token),
 *     * the user signs out in another browser tab.
 * - Exposes a one-off `notice` (e.g. "session expired") for the login page.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedHandler } from '../api/client';
import { tokenStorage } from '../api/tokenStorage';
import { fetchCurrentUser, login as loginRequest } from '../api/auth.api';
import { getTokenExpiry, isTokenExpired } from '../utils/jwt';

const AuthContext = createContext(null);

const EXPIRED_NOTICE = 'Your session has expired. Please sign in again.';
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/*
 * endReason records why the last session ended:
 *   'expired' - token expired / rejected: after re-login the user is returned
 *               to the page they were on.
 *   'logout'  - explicit sign-out: the next sign-in starts at that user's own
 *               dashboard (never on the previous user's page).
 */
function initialAuthState() {
  const token = tokenStorage.get();
  if (!token) return { status: 'anonymous', user: null, endReason: null };
  if (isTokenExpired(token)) {
    tokenStorage.clear();
    return { status: 'anonymous', user: null, endReason: 'expired' };
  }
  return { status: 'loading', user: null, endReason: null };
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(initialAuthState);
  const [notice, setNotice] = useState(() => (auth.endReason === 'expired' ? EXPIRED_NOTICE : null));

  const endSession = useCallback((reason, message = null) => {
    tokenStorage.clear();
    setAuth({ status: 'anonymous', user: null, endReason: reason });
    setNotice(message);
  }, []);

  // Any 401 on an authenticated request ends the session.
  useEffect(() => {
    setUnauthorizedHandler(() => endSession('expired', EXPIRED_NOTICE));
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  // Restore a saved session.
  useEffect(() => {
    if (auth.status !== 'loading') return undefined;
    const controller = new AbortController();
    fetchCurrentUser(controller.signal)
      .then((user) => setAuth({ status: 'authenticated', user, endReason: null }))
      .catch((err) => {
        if (err.name === 'AbortError' || err.status === 401) return; // 401 handled globally
        setAuth({ status: 'anonymous', user: null, endReason: null });
        setNotice(err.status === 0 ? err.message : 'We could not restore your session. Please sign in again.');
      });
    return () => controller.abort();
  }, [auth.status]);

  // Sign out exactly when the token expires.
  useEffect(() => {
    if (auth.status !== 'authenticated') return undefined;
    const expiry = getTokenExpiry(tokenStorage.get());
    if (expiry === null) return undefined;
    const remaining = expiry - Date.now();
    if (remaining <= 0) {
      endSession('expired', EXPIRED_NOTICE);
      return undefined;
    }
    const timer = setTimeout(() => endSession('expired', EXPIRED_NOTICE), Math.min(remaining, MAX_TIMEOUT_MS));
    return () => clearTimeout(timer);
  }, [auth.status, endSession]);

  // Signing out in another tab signs out this tab too.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === tokenStorage.key && !event.newValue) endSession('logout');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [endSession]);

  const login = useCallback(async (email, password) => {
    const { token, user } = await loginRequest(email, password);
    tokenStorage.set(token);
    setNotice(null);
    setAuth({ status: 'authenticated', user, endReason: null });
    return user;
  }, []);

  const logout = useCallback(() => endSession('logout'), [endSession]);
  const clearNotice = useCallback(() => setNotice(null), []);

  const value = useMemo(
    () => ({
      status: auth.status,
      user: auth.user,
      isAuthenticated: auth.status === 'authenticated',
      endReason: auth.endReason,
      notice,
      login,
      logout,
      clearNotice,
    }),
    [auth.status, auth.user, auth.endReason, notice, login, logout, clearNotice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
