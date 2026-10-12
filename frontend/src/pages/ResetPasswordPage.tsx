import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Container, Link, TextField, Typography } from '@mui/material';
import { apiErrorMessage, resetPassword } from '../lib/api';

/** Sets a new password from a ?token= reset link. */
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
    <Container maxWidth="sm">
      <Box sx={{ mt: 8 }}>
        <Typography variant="h4" gutterBottom>
          Choose a new password
        </Typography>

        {!token && (
          <Alert severity="error" sx={{ mt: 2 }}>
            This link is missing its token. Please request a fresh reset link.
          </Alert>
        )}

        {done ? (
          <Alert severity="success" sx={{ mt: 2 }}>
            Password reset.{' '}
            <Link component={RouterLink} to="/login">
              Log in with your new password
            </Link>
          </Alert>
        ) : (
          token && (
            <Box component="form" onSubmit={onSubmit} sx={{ mt: 2 }}>
              {error && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {error}
                </Alert>
              )}
              <TextField
                label="New password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                fullWidth
                helperText="10+ characters with upper/lowercase, a digit and a special character."
                sx={{ mt: 2 }}
              />
              <Button type="submit" variant="contained" fullWidth sx={{ mt: 2 }}>
                Reset password
              </Button>
            </Box>
          )
        )}
      </Box>
    </Container>
  );
}
