import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { AuthProvider, useAuth } from './auth/AuthContext';
import AdminRoute from './auth/AdminRoute';
import ProtectedRoute from './auth/ProtectedRoute';
import { afterLoginPath } from './auth/redirect';
import Layout from './components/Layout';
import AdminHomePage from './pages/admin/AdminHomePage';
import AdminLayout from './pages/admin/AdminLayout';
import AdminPostsPage from './pages/admin/AdminPostsPage';
import AdminPostingDetailsPage from './pages/admin/AdminPostingDetailsPage';
import AdminUserPostingsPage from './pages/admin/AdminUserPostingsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import BrowsePostingsPage from './pages/BrowsePostingsPage';
import CreatePostingPage from './pages/CreatePostingPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import MyPostingsPage from './pages/MyPostingsPage';
import PostingDetailsPage from './pages/PostingDetailsPage';
import ProfileEditPage from './pages/ProfileEditPage';
import ProfilePage from './pages/ProfilePage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SignUpPage from './pages/SignUpPage';
import VerifyEmailPage from './pages/VerifyEmailPage';

/**
 * The landing page is the public entry with login / sign-up options;
 * signed-in users go straight to the postings feed (US-11).
 */
function RootRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/postings'} replace />;
  return <LandingPage />;
}

/** Log in and sign up are for visitors; a signed-in user goes to the app. */
function GuestRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { state } = useLocation();
  if (loading) return null;
  if (user) return <Navigate to={afterLoginPath(state, user.role)} replace />;
  return <>{children}</>;
}

/** Profile screens share the sidebar shell with the feed. */
function ProfileScreen({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <Layout>
        <Box sx={{ maxWidth: 900 }}>{children}</Box>
      </Layout>
    </ProtectedRoute>
  );
}

function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <Layout>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
          {title}
        </Typography>
        <Typography sx={{ color: '#6B7280' }}>{description}</Typography>
      </Box>
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public: landing + auth screens */}
          <Route path="/" element={<RootRoute />} />
          <Route path="/signup" element={<GuestRoute><SignUpPage /></GuestRoute>} />
          <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />

          {/* Admin area (US-25) with Users (US-26) and Posts (US-27); the
              overview dashboard (US-28) plugs into this shell. */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            }
          >
            <Route index element={<AdminHomePage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="users/:userId" element={<AdminUserPostingsPage />} />
            <Route path="posts" element={<AdminPostsPage />} />
            <Route path="posts/:postId" element={<AdminPostingDetailsPage />} />
          </Route>

          {/* Postings feed and details (US-11); the main page after log in */}
          <Route path="/postings" element={<ProtectedRoute><BrowsePostingsPage /></ProtectedRoute>} />
          <Route path="/postings/:id" element={<ProtectedRoute><PostingDetailsPage /></ProtectedRoute>} />

          {/* Profile (US-04, US-05, US-06) */}
          <Route path="/profile" element={<ProfileScreen><ProfilePage /></ProfileScreen>} />
          <Route path="/profile/edit" element={<ProfileScreen><ProfileEditPage /></ProfileScreen>} />

          {/* Navigation modules not built yet, sharing the common layout */}
          <Route
            path="/create-posting"
            element={
              <ProtectedRoute>
                <CreatePostingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-applications"
            element={
              <ProtectedRoute>
                <PlaceholderPage
                  title="My applications"
                  description="Track the status of positions and projects you applied for."
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-postings"
            element={
              <ProtectedRoute>
                <MyPostingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-postings/:id/edit"
            element={
              <ProtectedRoute>
                <CreatePostingPage />
              </ProtectedRoute>
            }
          />
          {/* US-09 "View applicants" lands here; the applicants page itself comes with US-16 */}
          <Route
            path="/my-postings/:id/applicants"
            element={
              <ProtectedRoute>
                <PlaceholderPage
                  title="Applicants"
                  description="Review the students who applied to this posting and their notes."
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <PlaceholderPage
                  title="Notifications"
                  description="Recent updates regarding applications and project postings."
                />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
