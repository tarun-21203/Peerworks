import { useNavigate } from 'react-router-dom';
import { Button, Container, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';

/**
 * Post-auth placeholder (feature/auth scope): confirms the session and
 * nothing more. Other modules build their pages on their own branches.
 */
export default function AuthenticatedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <Container maxWidth="sm" sx={{ mt: 12, textAlign: 'center' }}>
      <Typography variant="h4" gutterBottom>
        You are successfully authenticated.
      </Typography>
      {user && (
        <Typography color="text.secondary" sx={{ mb: 4 }}>
          Signed in as {user.email}
        </Typography>
      )}
      <Button variant="outlined" onClick={() => navigate('/profile')} sx={{ mr: 1.5 }}>
        My profile
      </Button>
      <Button variant="contained" onClick={handleLogout}>
        Log out
      </Button>
    </Container>
  );
}
