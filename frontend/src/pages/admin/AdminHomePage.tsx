import { useEffect, useState } from 'react';
import { Box, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import { useAuth } from '../../auth/AuthContext';
import { adminService, type AdminOverview } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';

/**
 * US-25: admin home — the landing page of the admin area.
 * US-28: the overview dashboard (users / posts / matches), fetched on load.
 */
export default function AdminHomePage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getOverview()
      .then(setOverview)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load overview. Please try again.')))
      .finally(() => setLoading(false));
  }, []);

  const cards = overview
    ? [
        { label: 'Users', value: overview.userCount },
        { label: 'Posts', value: overview.postingCount },
        { label: 'Matches', value: overview.matchCount },
      ]
    : [];

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        Admin
      </Typography>
      <Typography sx={{ color: '#6B7280', mb: 3 }}>
        Signed in as {user?.name} ({user?.email}).
      </Typography>

      {loading ? (
        <CircularProgress size={28} />
      ) : error ? (
        <Typography sx={{ color: '#B91C1C' }}>{error}</Typography>
      ) : (
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          {cards.map((card) => (
            <Card key={card.label} elevation={0} sx={{ border: '1px solid #E5E7EB', borderRadius: 2, minWidth: 160 }}>
              <CardContent>
                <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827' }}>
                  {card.value}
                </Typography>
                <Typography sx={{ color: '#6B7280' }}>{card.label}</Typography>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
}
