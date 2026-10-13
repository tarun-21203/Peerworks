import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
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

/** Sign up — centred card per the Figma design. */
export default function SignUpPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/verify-email', { state: { email: email.trim() } });
    } catch (err) {
      setError(apiErrorMessage(err, 'Sign up failed. Please try again.'));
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
              Create your account
            </Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Join PeerWork with your Dalhousie university email.
            </Typography>
            {error && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {error}
              </Alert>
            )}
            <Box component="form" onSubmit={onSubmit} sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                label="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
              />
              <TextField
                label="University email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="you@dal.ca"
                helperText="Must end in @dal.ca"
              />
              <TextField
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                helperText="At least 10 characters, with upper/lowercase, a digit and a symbol."
              />
              <TextField
                label="Confirm password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
              <Button type="submit" variant="contained" size="large" fullWidth disabled={busy} sx={{ mt: 1 }}>
                {busy ? 'Creating account…' : 'Create account'}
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
              Already have an account? <Link component={RouterLink} to="/login">Log in</Link>
            </Typography>
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
}
