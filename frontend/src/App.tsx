import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import ProfileRequiredRoute from './auth/ProfileRequiredRoute';
import ProtectedRoute from './auth/ProtectedRoute';
import ProfileLayout from './components/ProfileLayout';
import AuthenticatedPage from './pages/AuthenticatedPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import OAuthCallbackPage from './pages/OAuthCallbackPage';
import ProfileEditPage from './pages/ProfileEditPage';
import ProfilePage from './pages/ProfilePage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SignUpPage from './pages/SignUpPage';
import VerifyEmailPage from './pages/VerifyEmailPage';

/**
 * Auth-only routes (feature/auth): the landing page is the public entry
 * with login / sign-up options; after auth the app shows one
 * confirmation page.
 */
function RootRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/authenticated" replace />;
  return <LandingPage />;
}

function ProfileScreen({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <ProfileLayout>{children}</ProfileLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public: landing + auth screens */}
          <Route path="/" element={<RootRoute />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/oauth/callback" element={<OAuthCallbackPage />} />

          {/* Authenticated: needs an active profile first (US-04 AC3) */}
          <Route
            path="/authenticated"
            element={
              <ProtectedRoute>
                <ProfileRequiredRoute>
                  <AuthenticatedPage />
                </ProfileRequiredRoute>
              </ProtectedRoute>
            }
          />

          {/* Profile (US-04, US-05, US-06) */}
          <Route path="/profile" element={<ProfileScreen><ProfilePage /></ProfileScreen>} />
          <Route path="/profile/edit" element={<ProfileScreen><ProfileEditPage /></ProfileScreen>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
