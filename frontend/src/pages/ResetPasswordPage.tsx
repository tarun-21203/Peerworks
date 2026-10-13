import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Link, TextField } from '@mui/material';
import { apiErrorMessage, resetPassword } from '../lib/api';
import AuthLayout from '../components/AuthLayout';

/** Sets a new password from a ?token= reset link. Logic unchanged. */
export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await resetPassword(token, newPassword);
      setDone(true);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not reset your password.'));
    }
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Pick a strong password you have not used before.">
      {!token && (
        <Alert severity="error">
          This link is missing its token. Please request a fresh reset link.
        </Alert>
      )}
      {done ? (
        <Alert severity="success">
          Password reset.{' '}
          <Link component={RouterLink} to="/login">
            Log in with your new password
          </Link>
        </Alert>
      ) : (
        token && (
          <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="New password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              fullWidth
              helperText="10+ characters with upper/lowercase, a digit and a special character."
            />
            <Button type="submit" variant="contained" size="large" fullWidth>
              Reset password
            </Button>
          </Box>
        )
      )}
    </AuthLayout>
  );
}
