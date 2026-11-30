/**
 * Persists the JWT between page reloads.
 *
 * Uses localStorage when available and falls back to memory (e.g. private
 * browsing with storage disabled). Only the signed token is stored - never
 * passwords or other secrets.
 */

const KEY = 'sutech.notice-board.token';
let memoryToken = null;

export const tokenStorage = {
  key: KEY,

  get() {
    try {
      return window.localStorage.getItem(KEY) ?? memoryToken;
    } catch {
      return memoryToken;
    }
  },

  set(token) {
    memoryToken = token;
    try {
      window.localStorage.setItem(KEY, token);
    } catch {
      /* storage unavailable - memory fallback only */
    }
  },

  clear() {
    memoryToken = null;
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};
