/**
 * Reads the expiry of a JWT on the client.
 * NOTE: this only DECODES the payload to schedule sign-out; it does not verify
 * the signature. The backend verifies every token on every request.
 */

export function decodeJwtPayload(token) {
  try {
    const [, payload] = token.split('.');
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

/** @returns {number|null} Expiry as epoch milliseconds, or null if unknown */
export function getTokenExpiry(token) {
  const payload = token ? decodeJwtPayload(token) : null;
  return typeof payload?.exp === 'number' ? payload.exp * 1000 : null;
}

export function isTokenExpired(token, skewMs = 5000) {
  const expiry = getTokenExpiry(token);
  return expiry !== null && expiry - skewMs <= Date.now();
}
