import { useEffect, useState } from 'react';
import { Link as RouterLink, useLocation, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Link, TextField, Typography } from '@mui/material';
import { apiErrorMessage, resendVerification, verifyEmail } from '../lib/api';
import AuthLayout from '../components/AuthLayout';
import { dalEmailError } from '../lib/validation';

/**
 * Two modes:
 * - with ?token=: verifies the address (US-02 AC1),
 * - without: the "check your inbox" notice with a resend option (US-02 AC3).
 * Logic unchanged.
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
  const [emailError, setEmailError] = useState('');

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
    const problem = dalEmailError(email);
    setEmailError(problem);
    if (problem) return;
    try {
      await resendVerification(email.trim());
      setResent(true);
    } catch (err) {
      setMessage(apiErrorMessage(err, 'Could not resend the email.'));
    }
  }

  return (
    <AuthLayout title="Verify your email" subtitle="One last step before you can start using PeerWork.">
      {status === 'verifying' && <Typography>Verifying…</Typography>}

      {status === 'done' && (
        <Alert severity="success">
          {message}{' '}
          <Link component={RouterLink} to="/login">
            Log in
          </Link>
        </Alert>
      )}

      {status === 'error' && <Alert severity="error">{message}</Alert>}

      {(status === 'notice' || status === 'error') && (
        <Box sx={{ mt: 1 }}>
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
            <Box component="form" noValidate onSubmit={onResend} sx={{ mt: 2, display: 'flex', gap: 1 }}>
              <TextField
                label="Dal email"
                type="email"
                size="small"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError('');
                }}
                error={!!emailError}
                helperText={emailError || undefined}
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
    </AuthLayout>
  );
}
