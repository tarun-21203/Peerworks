import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import ProtectedRoute from './auth/ProtectedRoute';
import AppShell from './components/AppShell';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import HomePage from './pages/HomePage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import OAuthCallbackPage from './pages/OAuthCallbackPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SignUpPage from './pages/SignUpPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import PostingDetailsPage from './pages/PostingDetailsPage';
import CreatePostingPage from './pages/CreatePostingPage';
import MyApplicationsPage from './pages/MyApplicationsPage';
import MyPostingsPage from './pages/MyPostingsPage';
import ProfilePage from './pages/ProfilePage';
import NotificationsPage from './pages/NotificationsPage';

/** Root: landing for visitors, Home (in the app shell) for signed-in users. */
function RootRoute() {
  const { user } = useAuth();
  if (!user) return <LandingPage />;
  return (
    <AppShell>
      <HomePage />
    </AppShell>
  );
}

function Shelled({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/oauth/callback" element={<OAuthCallbackPage />} />

          {/* Authenticated, in the app shell */}
          <Route path="/" element={<RootRoute />} />
          <Route path="/create-posting" element={<Shelled><CreatePostingPage /></Shelled>} />
          <Route path="/postings/:id" element={<Shelled><PostingDetailsPage /></Shelled>} />
          <Route path="/applications" element={<Shelled><MyApplicationsPage /></Shelled>} />
          <Route path="/postings" element={<Shelled><MyPostingsPage /></Shelled>} />
          <Route path="/profile" element={<Shelled><ProfilePage /></Shelled>} />
          <Route path="/notifications" element={<Shelled><NotificationsPage /></Shelled>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
