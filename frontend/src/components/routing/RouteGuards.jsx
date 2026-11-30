/**
 * Route guards.
 *
 *  <ProtectedRoute>   requires a signed-in user (else -> /login, remembering the page)
 *  <RoleRoute role>   requires a specific role (else -> that user's own dashboard)
 *  <PublicOnlyRoute>  login page; signed-in users are sent to their dashboard
 *  <RoleHomeRedirect> "/" -> /student or /instructor
 *
 * These guards improve UX only. Authorisation is enforced by the backend on
 * every API request.
 */

import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { homePathFor, isPathAllowedForRole } from '../../utils/roles';
import { FullPageLoader } from '../ui/States';

export function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader label="Restoring your session…" />;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

export function RoleRoute({ role, children }) {
  const { user } = useAuth();
  if (user?.role !== role) return <Navigate to={homePathFor(user?.role)} replace />;
  return children;
}

export function PublicOnlyRoute({ children }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader label="Restoring your session…" />;
  if (status === 'authenticated') {
    const from = location.state?.from;
    const target =
      from && isPathAllowedForRole(from.pathname, user.role)
        ? `${from.pathname}${from.search ?? ''}`
        : homePathFor(user.role);
    return <Navigate to={target} replace />;
  }
  return children;
}

export function RoleHomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={homePathFor(user.role)} replace />;
}
