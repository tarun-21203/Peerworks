import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import ProtectedRoute from './auth/ProtectedRoute';
import BrowsePostingsPage from './pages/BrowsePostingsPage';
import PostingDetailsPage from './pages/PostingDetailsPage';
import LoginPage from './pages/LoginPage';
import OAuthCallbackPage from './pages/OAuthCallbackPage';
import SignUpPage from './pages/SignUpPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import Layout from './components/Layout';
import { Typography, Box } from '@mui/material';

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
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/oauth/callback" element={<OAuthCallbackPage />} />

          {/* Core Job Postings & Application Pages */}
          <Route path="/" element={<BrowsePostingsPage />} />
          <Route path="/postings/:id" element={<PostingDetailsPage />} />

          {/* Navigation modules sharing the common layout */}
          <Route
            path="/create-posting"
            element={
              <ProtectedRoute>
                <PlaceholderPage
                  title="Create posting"
                  description="Share an opening or project with Dalhousie students."
                />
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
                <PlaceholderPage
                  title="My postings"
                  description="Manage your posted openings and review applicant submissions."
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <PlaceholderPage
                  title="Profile"
                  description="Update your bio, department, skills, and interests."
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
