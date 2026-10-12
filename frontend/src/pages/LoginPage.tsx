import { useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Container,
  Divider,
  Link,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { apiErrorMessage, googleSignInUrl } from '../lib/api';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const oauthError = searchParams.get('error');
  const oauthErrorMessage =
    oauthError === 'non_dal_email'
      ? 'That Google account is not a Dalhousie account. Please use your @dal.ca Google account.'
      : oauthError
        ? 'Google sign-in failed. Please try again.'
        : null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      // US-03 AC1: verified users land in the app; profile completion is next.
      navigate(user.profileComplete ? '/' : '/', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Log in failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Container maxWidth="sm">
      <Box sx={{ mt: 8 }}>
        <Typography variant="h4" gutterBottom>
          Log in to PeerWork
        </Typography>
        {oauthErrorMessage && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {oauthErrorMessage}
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
        <Box component="form" onSubmit={onSubmit} sx={{ mt: 2, display: "flex", flexDirection: "column", gap: 2 }}>
          <TextField
            label="Dal email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
          <Button type="submit" variant="contained" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </Button>
        </Box>
        <Divider sx={{ my: 3 }}>or</Divider>
        <Button
          fullWidth
          variant="outlined"
          onClick={() => (window.location.href = googleSignInUrl())}
        >
          Continue with Google
        </Button>
        <Typography variant="body2" sx={{ mt: 3 }}>
          New to PeerWork? <Link component={RouterLink} to="/signup">Sign up with your Dal email</Link>
        </Typography>
        <Typography variant="body2" sx={{ mt: 1 }}>
          <Link component={RouterLink} to="/forgot-password">Forgot your password?</Link>
        </Typography>
      </Box>
    </Container>
  );
}
