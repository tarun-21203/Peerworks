import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import DisputeAccounts from '../../components/DisputeAccounts';
import { amountLabel, outcomeLabel } from '../../utils/disputes';
import { adminService, type AdminDispute } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';
import { formatRelativeTime } from '../../utils/formatters';

type Filter = AdminDispute['status'];

/**
 * US-47 AC1: every open payment dispute, with the project, both people and
 * each side's account; the decided ones are one click away.
 */
export default function AdminDisputesPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('OPEN');
  const [disputes, setDisputes] = useState<AdminDispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminService
      .getDisputes(filter)
      .then((list) => {
        if (active) setDisputes(list);
      })
      .catch((requestError: unknown) => {
        if (active) setError(apiErrorMessage(requestError, 'Could not load disputes. Please try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  const changeFilter = (next: Filter | null) => {
    if (!next || next === filter) return;
    setLoading(true);
    setError('');
    setDisputes([]);
    setFilter(next);
  };

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        Disputes
      </Typography>
      <Typography sx={{ color: '#6B7280', mb: 3 }}>
        Review each side’s account and decide where the held payment goes. Both students are told the outcome.
      </Typography>

      <ToggleButtonGroup
        value={filter}
        exclusive
        size="small"
        onChange={(_, next: Filter | null) => changeFilter(next)}
        aria-label="Which disputes to show"
        sx={{ mb: 3 }}
      >
        <ToggleButton value="OPEN" sx={{ textTransform: 'none', px: 2 }}>Open</ToggleButton>
        <ToggleButton value="RESOLVED" sx={{ textTransform: 'none', px: 2 }}>Decided</ToggleButton>
      </ToggleButtonGroup>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? (
        <CircularProgress size={28} />
      ) : error ? null : disputes.length === 0 ? (
        <Typography sx={{ color: '#6B7280' }}>
          {filter === 'OPEN' ? 'No open disputes right now.' : 'No disputes have been decided yet.'}
        </Typography>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {disputes.map((dispute) => (
            <Card key={dispute.bookingId} variant="outlined" sx={{ borderRadius: 3 }}>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                  <Typography sx={{ fontWeight: 700, fontSize: '1.05rem', color: '#111827' }}>
                    {dispute.postingTitle}
                  </Typography>
                  <Chip
                    size="small"
                    color={dispute.status === 'OPEN' ? 'warning' : 'default'}
                    label={dispute.status === 'OPEN' ? 'Open' : outcomeLabel(dispute)}
                  />
                  <Typography sx={{ color: '#6B7280', fontSize: '0.875rem' }}>{amountLabel(dispute)}</Typography>
                  <Typography sx={{ color: '#9CA3AF', fontSize: '0.8rem', ml: 'auto' }}>
                    {dispute.status === 'OPEN' || !dispute.decidedAt
                      ? `Raised ${formatRelativeTime(dispute.raisedAt)}`
                      : `Decided ${formatRelativeTime(dispute.decidedAt)}`}
                  </Typography>
                </Box>
                <DisputeAccounts dispute={dispute} />
                {dispute.decisionNote && (
                  <Typography sx={{ color: '#374151' }}>{`Note: ${dispute.decisionNote}`}</Typography>
                )}
                <Box>
                  <Button
                    variant={dispute.status === 'OPEN' ? 'contained' : 'outlined'}
                    onClick={() => navigate(`/admin/disputes/${dispute.bookingId}`)}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    {dispute.status === 'OPEN' ? 'Review dispute' : 'View decision'}
                  </Button>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
}
