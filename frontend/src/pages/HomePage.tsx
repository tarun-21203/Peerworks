import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Container, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';

export default function HomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ mt: 8 }}>
        <Typography variant="h4" gutterBottom>
          Welcome, {user?.name}
        </Typography>
        {!user?.profileComplete && (
          <Alert severity="info" sx={{ mb: 3 }}>
            Your profile is not set up yet. Profile setup arrives with the profile module (US-04).
          </Alert>
        )}
        <Typography variant="body1" color="text.secondary" gutterBottom>
          You are signed in as {user?.email}. The PeerWork feed, postings and applications will live
          here as the other modules land.
        </Typography>
        <Button variant="outlined" onClick={onLogout} sx={{ mt: 2 }}>
          Log out
        </Button>
      </Box>
    </Container>
  );
}
