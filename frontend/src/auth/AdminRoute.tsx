import { Link as RouterLink, Navigate, useLocation } from 'react-router-dom';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';

/**
 * US-25: the admin area is for administrators only. Anonymous visitors are
 * sent to login (and back afterwards); signed-in non-administrators are
 * denied. The backend enforces the same rule on /api/v1/admin/** — this
 * guard only keeps the UI honest.
 */
export default function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (user.role !== 'ADMIN') {
    return (
      <Box sx={{ maxWidth: 520, mx: 'auto', mt: 10, px: 3, textAlign: 'center' }}>
        <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
          Access denied
        </Typography>
        <Typography sx={{ color: '#6B7280', mb: 3 }}>
          This area is for administrators only.
        </Typography>
        <Button component={RouterLink} to="/postings" variant="contained">
          Go to postings
        </Button>
      </Box>
    );
  }
  return <>{children}</>;
}
