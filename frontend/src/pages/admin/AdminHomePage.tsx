import { Box, Typography } from '@mui/material';
import { useAuth } from '../../auth/AuthContext';

/**
 * US-25: admin home — the landing page of the admin area.
 * US-28 turns this page into the overview dashboard (users / posts / matches).
 */
export default function AdminHomePage() {
  const { user } = useAuth();

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        Admin
      </Typography>
      <Typography sx={{ color: '#6B7280' }}>
        Signed in as {user?.name} ({user?.email}).
      </Typography>
    </Box>
  );
}
