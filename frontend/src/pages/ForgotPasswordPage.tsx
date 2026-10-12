import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Container, Link, TextField, Typography } from '@mui/material';
import { apiErrorMessage, forgotPassword } from '../lib/api';

/** Requests a password reset link. Always shows the same message (no enumeration). */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not send the reset email.'));
    }
  }

  return (
    <Container maxWidth="sm">
      <Box sx={{ mt: 8 }}>
        <Typography variant="h4" gutterBottom>
          Forgot your password?
        </Typography>

        {sent ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            If the email is registered, a password reset link is on its way. It expires in 1 hour.
          </Alert>
        ) : (
          <Box component="form" onSubmit={onSubmit} sx={{ mt: 2 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Enter your Dal email and we will send you a link to choose a new password.
            </Typography>
            {error && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {error}
              </Alert>
            )}
            <TextField
              label="Dal email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              fullWidth
              sx={{ mt: 2 }}
            />
            <Button type="submit" variant="contained" fullWidth sx={{ mt: 2 }}>
              Send reset link
            </Button>
          </Box>
        )}

        <Box sx={{ mt: 3 }}>
          <Link component={RouterLink} to="/login">
            Back to log in
          </Link>
        </Box>
      </Box>
    </Container>
  );
}
