import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { AuthProvider, useAuth } from './auth/AuthContext';
import ProfileRequiredRoute from './auth/ProfileRequiredRoute';
import ProtectedRoute from './auth/ProtectedRoute';
import { afterLoginPath } from './auth/redirect';
import Layout from './components/Layout';
import BrowsePostingsPage from './pages/BrowsePostingsPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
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
  if (user) return <Navigate to="/postings" replace />;
  return <LandingPage />;
}

/** Log in and sign up are for visitors; a signed-in user goes to the app. */
function GuestRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { state } = useLocation();
  if (loading) return null;
  if (user) return <Navigate to={afterLoginPath(state)} replace />;
  return <>{children}</>;
}

/** Signed in and has an active profile (US-04 AC3). */
function ActiveProfileRoute({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <ProfileRequiredRoute>{children}</ProfileRequiredRoute>
    </ProtectedRoute>
  );
}

/**
 * Profile screens share the sidebar shell with the feed. They are not behind
 * the profile gate, since this is where an incomplete profile gets completed.
 */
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

          {/* Postings feed and details (US-11); the main page after log in */}
          <Route path="/postings" element={<ActiveProfileRoute><BrowsePostingsPage /></ActiveProfileRoute>} />
          <Route path="/postings/:id" element={<ActiveProfileRoute><PostingDetailsPage /></ActiveProfileRoute>} />

          {/* Profile (US-04, US-05, US-06) */}
          <Route path="/profile" element={<ProfileScreen><ProfilePage /></ProfileScreen>} />
          <Route path="/profile/edit" element={<ProfileScreen><ProfileEditPage /></ProfileScreen>} />

          {/* Navigation modules not built yet, sharing the common layout */}
          <Route
            path="/create-posting"
            element={
              <ActiveProfileRoute>
                <PlaceholderPage
                  title="Create posting"
                  description="Share an opening or project with Dalhousie students."
                />
              </ActiveProfileRoute>
            }
          />
          <Route
            path="/my-applications"
            element={
              <ActiveProfileRoute>
                <PlaceholderPage
                  title="My applications"
                  description="Track the status of positions and projects you applied for."
                />
              </ActiveProfileRoute>
            }
          />
          <Route
            path="/my-postings"
            element={
              <ActiveProfileRoute>
                <PlaceholderPage
                  title="My postings"
                  description="Manage your posted openings and review applicant submissions."
                />
              </ActiveProfileRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ActiveProfileRoute>
                <PlaceholderPage
                  title="Notifications"
                  description="Recent updates regarding applications and project postings."
                />
              </ActiveProfileRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
