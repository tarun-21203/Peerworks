import { useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Link, TextField, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { afterLoginPath } from '../auth/redirect';
import { accountSuspendedNotice, apiErrorMessage, type SuspendedNotice } from '../lib/api';
import AccountSuspendedDialog from '../components/AccountSuspendedDialog';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import { requiredError } from '../lib/validation';

/** Log in — split branded layout. Logic unchanged. */
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  // US-46 AC2: a suspended account gets a popup with the reason and every admin instead.
  const [suspendedNotice, setSuspendedNotice] = useState<SuspendedNotice | null>(null);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const found = {
      email: requiredError(email, 'Email is required'),
      password: requiredError(password, 'Password is required'),
    };
    setFieldErrors(found);
    if (found.email || found.password) return;
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      navigate(afterLoginPath(state, user.role), { replace: true });
    } catch (err) {
      const notice = accountSuspendedNotice(err);
      if (notice) {
        setSuspendedNotice(notice);
      } else {
        setError(apiErrorMessage(err, 'Log in failed. Please try again.'));
      }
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
      <Box component="form" noValidate onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField
          label="University email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFieldErrors((prev) => ({ ...prev, email: '' }));
          }}
          error={!!fieldErrors.email}
          helperText={fieldErrors.email || undefined}
          required
          autoComplete="email"
          placeholder="you@dal.ca"
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            setFieldErrors((prev) => ({ ...prev, password: '' }));
          }}
          error={!!fieldErrors.password}
          helperText={fieldErrors.password || undefined}
          autoComplete="current-password"
        />
        {/* Log in comes before "Forgot password?" in the Tab order; `order` keeps the link shown above it. */}
        <Button type="submit" variant="contained" size="large" fullWidth disabled={busy} sx={{ order: 2 }}>
          {busy ? 'Logging in…' : 'Log in'}
        </Button>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', order: 1 }}>
          <Link component={RouterLink} to="/forgot-password" variant="body2">
            Forgot password?
          </Link>
        </Box>
      </Box>
      <Typography variant="body2" sx={{ mt: 3 }} align="center">
        New to PeerWork? <Link component={RouterLink} to="/signup">Sign up with your Dal email</Link>
      </Typography>
      <AccountSuspendedDialog
        open={suspendedNotice !== null}
        adminEmails={suspendedNotice?.adminEmails ?? []}
        reason={suspendedNotice?.reason ?? null}
        onClose={() => setSuspendedNotice(null)}
      />
    </AuthLayout>
  );
}
