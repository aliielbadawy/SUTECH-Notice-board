import { Route, Routes } from 'react-router';
import { ProtectedRoute, PublicOnlyRoute, RoleHomeRedirect, RoleRoute } from './components/routing/RouteGuards';
import AppLayout from './layouts/AppLayout';
import AnnouncementDetailPage from './pages/AnnouncementDetailPage';
import AnnouncementFormPage from './pages/AnnouncementFormPage';
import InstructorDashboardPage from './pages/InstructorDashboardPage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import NoticeBoardPage from './pages/NoticeBoardPage';

/**
 * Routes
 *   /login                                   public (signed-in users are redirected)
 *   /                                        -> role dashboard
 *   /student                                 student dashboard (published notices)
 *   /announcements/:id                       details (any signed-in user)
 *   /instructor                              instructor dashboard
 *   /instructor/board                        published notices, student view
 *   /instructor/announcements/new            create
 *   /instructor/announcements/:id/edit       edit
 */
export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RoleHomeRedirect />} />
        <Route
          path="student"
          element={
            <RoleRoute role="student">
              <NoticeBoardPage />
            </RoleRoute>
          }
        />
        <Route path="announcements/:id" element={<AnnouncementDetailPage />} />
        <Route
          path="instructor"
          element={
            <RoleRoute role="instructor">
              <InstructorDashboardPage />
            </RoleRoute>
          }
        />
        <Route
          path="instructor/board"
          element={
            <RoleRoute role="instructor">
              <NoticeBoardPage />
            </RoleRoute>
          }
        />
        <Route
          path="instructor/announcements/new"
          element={
            <RoleRoute role="instructor">
              <AnnouncementFormPage />
            </RoleRoute>
          }
        />
        <Route
          path="instructor/announcements/:id/edit"
          element={
            <RoleRoute role="instructor">
              <AnnouncementFormPage />
            </RoleRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
