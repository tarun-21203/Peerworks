import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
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

export default function SignUpPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await register(name.trim(), email.trim(), password);
      // US-01 AC1: the account is created unverified; prompt email verification.
      navigate('/verify-email', { state: { email: email.trim() } });
    } catch (err) {
      setError(apiErrorMessage(err, 'Sign up failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Container maxWidth="sm">
      <Box sx={{ mt: 8 }}>
        <Typography variant="h4" gutterBottom>
          Join PeerWork
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          PeerWork is for Dalhousie students — you need a @dal.ca email address.
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
        <Box component="form" onSubmit={onSubmit} sx={{ mt: 2, display: "flex", flexDirection: "column", gap: 2 }}>
          <TextField
            label="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoComplete="name"
          />
          <TextField
            label="Dal email"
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
            autoComplete="new-password"
            helperText="At least 10 characters, with upper/lowercase, a digit and a symbol."
          />
          <Button type="submit" variant="contained" disabled={busy}>
            {busy ? 'Creating account…' : 'Sign up'}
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
          Already have an account? <Link component={RouterLink} to="/login">Log in</Link>
        </Typography>
      </Box>
    </Container>
  );
}
