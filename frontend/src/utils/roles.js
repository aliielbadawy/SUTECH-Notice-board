/** Role-based navigation helpers. */

export function homePathFor(role) {
  return role === 'instructor' ? '/instructor' : '/student';
}

/** Whether a "return to" path after login is appropriate for this role. */
export function isPathAllowedForRole(pathname, role) {
  if (!pathname || pathname === '/' || pathname.startsWith('/login')) return false;
  if (pathname.startsWith('/instructor')) return role === 'instructor';
  if (pathname.startsWith('/student')) return role === 'student';
  return true;
}
