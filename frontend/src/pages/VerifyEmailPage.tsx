import { useEffect, useState } from 'react';
import { Link as RouterLink, useLocation, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Container, Link, TextField, Typography } from '@mui/material';
import { apiErrorMessage, resendVerification, verifyEmail } from '../lib/api';

/**
 * Two modes:
 * - with ?token=: verifies the address (US-02 AC1),
 * - without: the "check your inbox" notice with a resend option (US-02 AC3).
 */
export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const token = searchParams.get('token');
  const signedUpEmail = (location.state as { email?: string } | null)?.email ?? '';

  const [status, setStatus] = useState<'verifying' | 'done' | 'error' | 'notice'>(
    token ? 'verifying' : 'notice',
  );
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(signedUpEmail);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (!token) return;
    verifyEmail(token)
      .then((msg) => {
        setMessage(msg);
        setStatus('done');
      })
      .catch((err) => {
        setMessage(apiErrorMessage(err, 'Verification failed.'));
        setStatus('error');
      });
  }, [token]);

  async function onResend(e: React.FormEvent) {
    e.preventDefault();
    try {
      await resendVerification(email.trim());
      setResent(true);
    } catch (err) {
      setMessage(apiErrorMessage(err, 'Could not resend the email.'));
    }
  }

  return (
    <Container maxWidth="sm">
      <Box sx={{ mt: 8 }}>
        <Typography variant="h4" gutterBottom>
          Verify your email
        </Typography>

        {status === 'verifying' && <Typography>Verifying…</Typography>}

        {status === 'done' && (
          <Alert severity="success" sx={{ mt: 2 }}>
            {message}{' '}
            <Link component={RouterLink} to="/login">
              Log in
            </Link>
          </Alert>
        )}

        {status === 'error' && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {message}
          </Alert>
        )}

        {(status === 'notice' || status === 'error') && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {signedUpEmail
                ? `We sent a verification link to ${signedUpEmail}. Open it to activate your account.`
                : 'Enter your Dal email below and we will send you a fresh verification link.'}
            </Typography>
            {resent ? (
              <Alert severity="info" sx={{ mt: 2 }}>
                If the email is registered, a new verification link is on its way.
              </Alert>
            ) : (
              <Box component="form" onSubmit={onResend} sx={{ mt: 2, display: "flex", gap: 1 }}>
                <TextField
                  label="Dal email"
                  type="email"
                  size="small"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  fullWidth
                />
                <Button type="submit" variant="outlined">
                  Resend
                </Button>
              </Box>
            )}
          </Box>
        )}
      </Box>
    </Container>
  );
}
