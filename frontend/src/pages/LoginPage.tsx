import { useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Link, TextField, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { apiErrorMessage } from '../lib/api';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';

/** Log in — split branded layout. Logic unchanged. */
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
      // Back to the page that asked for login, else the main page. The profile
      // gate sends first-time users to create a profile either way.
      const from = typeof state?.from === 'string' && state.from.startsWith('/') ? state.from : '/postings';
      navigate(from, { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Log in failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your PeerWork account.">
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField
          label="University email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          placeholder="you@dal.ca"
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Link component={RouterLink} to="/forgot-password" variant="body2">
            Forgot password?
          </Link>
        </Box>
        <Button type="submit" variant="contained" size="large" fullWidth disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </Button>
      </Box>
      <Typography variant="body2" sx={{ mt: 3 }} align="center">
        New to PeerWork? <Link component={RouterLink} to="/signup">Sign up with your Dal email</Link>
      </Typography>
    </AuthLayout>
  );
}
