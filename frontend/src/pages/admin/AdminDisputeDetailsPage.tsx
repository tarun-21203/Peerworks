import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBackRounded';
import DisputeAccounts from '../../components/DisputeAccounts';
import { amountLabel } from '../../utils/disputes';
import ResolveDisputeDialog from '../../components/ResolveDisputeDialog';
import { adminService, type AdminDispute, type DisputeOutcome } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';
import type { Milestone } from '../../types';
import { formatCalendarDate, formatRelativeTime } from '../../utils/formatters';

const MILESTONE_LABELS: Record<Milestone['status'], string> = {
  TO_DO: 'To do',
  AWAITING_CONFIRMATION: 'Marked done, awaiting confirmation',
  COMPLETE: 'Complete',
};

const cardSx = { border: '1px solid #E5E7EB', borderRadius: 3, backgroundColor: '#FFFFFF' };

/**
 * US-47: one dispute in full. AC1: both people and each side's account, with
 * the agreed scope and milestones to judge it by. AC2: release the payment to
 * the applicant or refund it to the poster, with a note both students see (AC3).
 */
export default function AdminDisputeDetailsPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();
  const [dispute, setDispute] = useState<AdminDispute | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // The chosen outcome stays set while the dialog closes, so its wording does not change mid-fade.
  const [outcome, setOutcome] = useState<DisputeOutcome>('RELEASE');
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!bookingId) return;
    adminService
      .getDispute(bookingId)
      .then(setDispute)
      .catch((requestError: unknown) => setError(apiErrorMessage(requestError, 'Could not load this dispute.')))
      .finally(() => setLoading(false));
  }, [bookingId]);

  const choose = (chosen: DisputeOutcome) => {
    setOutcome(chosen);
    setDialogOpen(true);
  };

  const decide = async (note: string) => {
    if (!dispute) return;
    const result = await adminService.resolveDispute(dispute.bookingId, outcome, note);
    setDispute(result);
    setDialogOpen(false);
  };

  return (
    <Box>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate('/admin/disputes')}
        sx={{ color: '#1B4D3E', textTransform: 'none', fontWeight: 600, mb: 2 }}
      >
        Back to disputes
      </Button>

      {loading && <CircularProgress size={28} />}
      {!loading && error && <Alert severity="error">{error}</Alert>}

      {!loading && dispute && (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 0.5 }}>
            <Typography variant="h4" component="h1" sx={{ fontWeight: 800, color: '#111827' }}>
              {dispute.postingTitle}
            </Typography>
            <Chip
              size="small"
              color={dispute.status === 'OPEN' ? 'warning' : 'default'}
              label={dispute.status === 'OPEN' ? 'Open dispute' : 'Decided'}
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 3 }}>
            <Typography sx={{ color: '#374151', fontWeight: 600 }}>{amountLabel(dispute)}</Typography>
            <Typography sx={{ color: '#6B7280' }}>{`Raised ${formatRelativeTime(dispute.raisedAt)}`}</Typography>
          </Box>

          <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" component="h2" sx={{ fontWeight: 700, mb: 2 }}>
                Each side’s account
              </Typography>
              <DisputeAccounts dispute={dispute} />
            </CardContent>
          </Card>

          <Card elevation={0} sx={{ ...cardSx, mt: 2.5 }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" component="h2" sx={{ fontWeight: 700, mb: 2 }}>
                What was agreed
              </Typography>
              <Typography sx={{ color: '#111827', whiteSpace: 'pre-wrap' }}>{dispute.scope}</Typography>
              <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', mt: 1, mb: 2 }}>
                Due {formatCalendarDate(dispute.dueDate)}
              </Typography>
              {dispute.milestones.length === 0 ? (
                <Typography sx={{ color: '#6B7280' }}>No milestones were set.</Typography>
              ) : (
                <Stack component="ul" spacing={1} aria-label="Milestones" sx={{ m: 0, p: 0, listStyle: 'none' }}>
                  {dispute.milestones.map((milestone) => (
                    <Box component="li" key={milestone.id} sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                      <Typography sx={{ color: '#111827', fontWeight: 600 }}>{milestone.title}</Typography>
                      <Typography sx={{ color: '#6B7280', fontSize: '0.875rem' }}>
                        {`Due ${formatCalendarDate(milestone.dueDate)} · ${MILESTONE_LABELS[milestone.status]}`}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>

          <Card elevation={0} sx={{ ...cardSx, mt: 2.5 }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" component="h2" sx={{ fontWeight: 700, mb: 2 }}>
                Decision
              </Typography>
              {dispute.status === 'OPEN' ? (
                <OpenDecision dispute={dispute} onDecide={choose} />
              ) : (
                <Decided dispute={dispute} />
              )}
            </CardContent>
          </Card>

          <ResolveDisputeDialog
            open={dialogOpen}
            outcome={outcome}
            postingTitle={dispute.postingTitle}
            amount={dispute.amount}
            posterName={dispute.poster.name}
            applicantName={dispute.applicant.name}
            onCancel={() => setDialogOpen(false)}
            onConfirm={decide}
          />
        </>
      )}
    </Box>
  );
}

function OpenDecision({
  dispute,
  onDecide,
}: {
  dispute: AdminDispute;
  onDecide: (outcome: DisputeOutcome) => void;
}) {
  return (
    <>
      <Typography sx={{ color: '#4B5563', mb: 2 }}>
        Release the held payment to {dispute.applicant.name}, or refund it to {dispute.poster.name}.
      </Typography>
      {!dispute.applicantHasPayoutDetails && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: '10px' }}>
          {`${dispute.applicant.name} has not set up payout details yet, so the payment cannot be released to them until they do.`}
        </Alert>
      )}
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Button
          variant="contained"
          disabled={!dispute.applicantHasPayoutDetails}
          onClick={() => onDecide('RELEASE')}
          sx={{ textTransform: 'none', fontWeight: 600 }}
        >
          Release to applicant
        </Button>
        <Button
          variant="outlined"
          color="warning"
          onClick={() => onDecide('REFUND')}
          sx={{ textTransform: 'none', fontWeight: 600 }}
        >
          Refund to poster
        </Button>
      </Box>
    </>
  );
}

function Decided({ dispute }: { dispute: AdminDispute }) {
  const where = dispute.outcome === 'RELEASE'
    ? `released to ${dispute.applicant.name}`
    : `refunded to ${dispute.poster.name}`;
  return (
    <>
      <Alert severity="success" sx={{ mb: 2, borderRadius: '10px' }}>
        {`Decided: payment ${where}`}
      </Alert>
      {dispute.decisionNote && (
        <Typography sx={{ color: '#111827', whiteSpace: 'pre-wrap', mb: 1 }}>{dispute.decisionNote}</Typography>
      )}
      <Typography sx={{ color: '#6B7280', fontSize: '0.875rem' }}>
        {`Decided by ${dispute.decidedByName ?? 'an administrator'}${
          dispute.decidedAt ? ` · ${formatRelativeTime(dispute.decidedAt)}` : ''
        }`}
      </Typography>
    </>
  );
}
