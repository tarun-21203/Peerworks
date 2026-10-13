import { useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Divider,
  Link,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { apiErrorMessage, googleSignInUrl } from '../lib/api';

/** Log in — centred card per the Figma design. */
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
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Log in failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Container maxWidth="sm">
      <Box sx={{ mt: 8, mb: 6 }}>
        <Card>
          <CardContent sx={{ p: 4 }}>
            <Typography variant="h4" gutterBottom>
              Welcome back
            </Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Sign in to your PeerWork account.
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
            <Box component="form" onSubmit={onSubmit} sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                label="University email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="you@dal.ca"
              />
              <TextField
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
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
            <Divider sx={{ my: 3 }}>or</Divider>
            <Button
              fullWidth
              variant="outlined"
              size="large"
              onClick={() => (window.location.href = googleSignInUrl())}
            >
              Continue with Google
            </Button>
            <Typography variant="body2" sx={{ mt: 3 }} align="center">
              New to PeerWork? <Link component={RouterLink} to="/signup">Sign up with your Dal email</Link>
            </Typography>
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
}
