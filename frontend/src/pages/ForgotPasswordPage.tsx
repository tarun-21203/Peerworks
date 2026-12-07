import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Link, TextField } from '@mui/material';
import { apiErrorMessage, forgotPassword } from '../lib/api';
import AuthLayout from '../components/AuthLayout';
import { dalEmailError } from '../lib/validation';

/** Requests a password reset link. Always shows the same message (no enumeration). Logic unchanged. */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const problem = dalEmailError(email);
    setEmailError(problem);
    if (problem) return;
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not send the reset email.'));
    }
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your Dal email and we will send you a link to choose a new password."
    >
      {sent ? (
        <Alert severity="info">
          If the email is registered, a password reset link is on its way. It expires in 1 hour.
        </Alert>
      ) : (
        <Box component="form" noValidate onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Dal email"
            type="email"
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
          <Button type="submit" variant="contained" size="large" fullWidth>
            Send reset link
          </Button>
        </Box>
      )}
      <Box sx={{ mt: 3, textAlign: 'center' }}>
        <Link component={RouterLink} to="/login">
          Back to log in
        </Link>
      </Box>
    </AuthLayout>
  );
}
