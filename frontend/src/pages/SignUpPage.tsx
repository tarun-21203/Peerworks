import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Link, TextField, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { apiErrorMessage } from '../lib/api';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import { LIMITS, dalEmailError, firstError, maxLengthError, requiredError, strongPasswordError } from '../lib/validation';

type SignUpField = 'name' | 'email' | 'password' | 'confirmPassword';
type SignUpErrors = Partial<Record<SignUpField, string>>;

interface SignUpForm {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/** The server's sign-up rules (US-01), checked before anything is sent. */
function signUpErrorsOf(form: SignUpForm): SignUpErrors {
  const errors: SignUpErrors = {
    name: firstError(requiredError(form.name, 'Name is required'), maxLengthError(form.name, LIMITS.name, 'Name')),
    email: dalEmailError(form.email),
    password: strongPasswordError(form.password),
    confirmPassword: firstError(
      requiredError(form.confirmPassword, 'Confirm your password'),
      form.confirmPassword !== form.password ? 'Passwords do not match' : '',
    ),
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as SignUpErrors;
}

/** Sign up — split branded layout. Logic unchanged. */
export default function SignUpPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<SignUpErrors>({});

  const form = { name, email, password, confirmPassword };
  const clearError = (field: SignUpField) => setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  const checkField = (field: SignUpField) =>
    setFieldErrors((prev) => ({ ...prev, [field]: signUpErrorsOf(form)[field] }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const found = signUpErrorsOf(form);
    setFieldErrors(found);
    if (Object.keys(found).length > 0) return;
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
    <AuthLayout title="Create your account" subtitle="Join PeerWork with your Dalhousie university email.">
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Box component="form" noValidate onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField
          label="Full name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            clearError('name');
          }}
          onBlur={() => checkField('name')}
          error={!!fieldErrors.name}
          helperText={fieldErrors.name}
          required
          autoComplete="name"
        />
        <TextField
          label="University email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearError('email');
          }}
          onBlur={() => checkField('email')}
          error={!!fieldErrors.email}
          required
          autoComplete="email"
          placeholder="you@dal.ca"
          helperText={fieldErrors.email ?? 'Must end in @dal.ca'}
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            clearError('password');
          }}
          onBlur={() => checkField('password')}
          error={!!fieldErrors.password}
          autoComplete="new-password"
          helperText={fieldErrors.password ?? 'At least 10 characters, with upper/lowercase, a digit and a symbol.'}
        />
        <PasswordField
          label="Confirm password"
          value={confirmPassword}
          onChange={(value) => {
            setConfirmPassword(value);
            clearError('confirmPassword');
          }}
          onBlur={() => checkField('confirmPassword')}
          error={!!fieldErrors.confirmPassword}
          helperText={fieldErrors.confirmPassword}
          autoComplete="new-password"
        />
        <Button type="submit" variant="contained" size="large" fullWidth disabled={busy} sx={{ mt: 1 }}>
          {busy ? 'Creating account…' : 'Create account'}
        </Button>
      </Box>
      <Typography variant="body2" sx={{ mt: 3 }} align="center">
        Already have an account? <Link component={RouterLink} to="/login">Log in</Link>
      </Typography>
    </AuthLayout>
  );
}
