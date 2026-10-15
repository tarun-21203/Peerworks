import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, CircularProgress, Container, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';

/** Landing page for the Google OAuth2 flow: adopts the JWT and goes to the authenticated confirmation page. */
export default function OAuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { adoptToken } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setError('Google sign-in did not return a session. Please try again.');
      return;
    }
    adoptToken(token)
      .then(() => navigate('/authenticated', { replace: true }))
      .catch(() => setError('Could not complete Google sign-in. Please try again.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Container maxWidth="sm">
      <Box sx={{ mt: 8, textAlign: "center" }}>
        {error ? (
          <Alert severity="error">{error}</Alert>
        ) : (
          <>
            <CircularProgress />
            <Typography sx={{ mt: 2 }}>Completing Google sign-in…</Typography>
          </>
        )}
      </Box>
    </Container>
  );
}
