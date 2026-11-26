import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Link,
  Typography,
} from '@mui/material';
import Layout from '../components/Layout';
import PayoutForm from '../components/PayoutForm';
import ReviewForm from '../components/ReviewForm';
import { apiErrorMessage } from '../lib/api';
import { applicationService } from '../services/applicationService';
import { paymentService } from '../services/paymentService';
import { payoutService } from '../services/payoutService';
import type { Application, Payment, PayoutDetails } from '../types';
import { formatRelativeTime } from '../utils/formatters';

const cardSx = { border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' };

const STATUS_STYLES: Record<
  Application['status'],
  { label: string; color: 'default' | 'success' | 'error'; description: string }
> = {
  PENDING: {
    label: 'Pending',
    color: 'default',
    description: 'Your application is awaiting review.',
  },
  ACCEPTED: {
    label: 'Accepted',
    color: 'success',
    description: 'Your application was accepted.',
  },
  DECLINED: {
    label: 'Not selected',
    color: 'error',
    description: 'Your application was not selected.',
  },
};

export default function MyApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [paymentStatuses, setPaymentStatuses] = useState<Record<number, Payment>>({});
  // US-40: payout setup state. hasDetails null means unknown (status load
  // failed); the section stays hidden rather than breaking the page.
  const [payoutState, setPayoutState] = useState<{
    hasDetails: boolean | null;
    details: PayoutDetails | null;
  }>({ hasDetails: null, details: null });
  const [payoutFormOpen, setPayoutFormOpen] = useState(false);
  const [payoutReloadKey, setPayoutReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    applicationService
      .getMyApplications()
      .then((data) => {
        if (active) setApplications(data);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(apiErrorMessage(requestError, 'Could not load your applications. Please try again.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  // US-39: load the escrow status for each accepted application.
  useEffect(() => {
    const accepted = applications.filter((application) => application.status === 'ACCEPTED');
    const missing = accepted.filter((application) => !paymentStatuses[application.id]);
    if (missing.length === 0) return;
    let active = true;
    Promise.all(
      missing.map((application) =>
        Promise.resolve(paymentService.getPaymentStatus(application.id)).catch(() => null),
      ),
    ).then((payments) => {
      if (!active) return;
      setPaymentStatuses((current) => {
        const next = { ...current };
        missing.forEach((application, index) => {
          const payment = payments[index];
          if (payment) next[application.id] = payment;
        });
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [applications, paymentStatuses]);

  const retry = () => {
    setError('');
    setLoading(true);
    setReloadKey((current) => current + 1);
  };

  const hasAccepted = applications.some((application) => application.status === 'ACCEPTED');

  // US-40: load the payout status once an accepted application exists, and
  // the masked details when they are set up. A failed load leaves the
  // section hidden instead of breaking the page.
  useEffect(() => {
    if (!hasAccepted) return;
    let active = true;
    (async () => {
      try {
        const status = await payoutService.getPayoutStatus();
        if (!active) return;
        if (!status?.hasDetails) {
          setPayoutState({ hasDetails: false, details: null });
          return;
        }
        try {
          const details = await payoutService.getPayoutDetails();
          if (active) setPayoutState({ hasDetails: true, details });
        } catch {
          if (active) setPayoutState({ hasDetails: true, details: null });
        }
      } catch {
        if (active) setPayoutState({ hasDetails: null, details: null });
      }
    })();
    return () => {
      active = false;
    };
  }, [hasAccepted, payoutReloadKey]);

  const handlePayoutSaved = () => {
    setPayoutFormOpen(false);
    setPayoutReloadKey((current) => current + 1);
  };

  return (
    <Layout>
      <Box sx={{ maxWidth: 960 }}>
        <Box sx={{ mb: 3.5 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
            My applications
          </Typography>
          <Typography sx={{ color: '#6B7280' }}>
            Track the status of positions and projects you applied for.
          </Typography>
        </Box>

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}

        {!loading && error && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={retry}>
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {!loading && !error && applications.length === 0 && (
          <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ fontWeight: 700, color: '#111827', mb: 1 }}>
                You haven’t applied to any postings yet
              </Typography>
              <Typography sx={{ color: '#6B7280', mb: 2.5 }}>
                Applications you submit will appear here with their latest status.
              </Typography>
              <Button
                component={RouterLink}
                to="/postings"
                variant="contained"
                disableElevation
                sx={{ backgroundColor: '#1B4D3E', '&:hover': { backgroundColor: '#163F33' } }}
              >
                Browse postings
              </Button>
            </CardContent>
          </Card>
        )}

        {!loading && !error && applications.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* US-40: payout setup, shown only with an accepted application. */}
            {hasAccepted && payoutState.hasDetails === false && (
              <Card elevation={0} sx={cardSx}>
                <CardContent
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    justifyContent: 'space-between',
                    gap: 2,
                    p: { xs: 2.5, md: 3 },
                    '&:last-child': { pb: { xs: 2.5, md: 3 } },
                  }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 700, color: '#111827', mb: 0.5 }}>
                      Set up payout details
                    </Typography>
                    <Typography sx={{ color: '#6B7280', fontSize: '0.875rem' }}>
                      Add a bank account so you can be paid for an accepted booking.
                    </Typography>
                  </Box>
                  <Button
                    variant="contained"
                    disableElevation
                    onClick={() => setPayoutFormOpen(true)}
                    sx={{
                      backgroundColor: '#1B4D3E',
                      '&:hover': { backgroundColor: '#163F33' },
                      flexShrink: 0,
                    }}
                  >
                    Set up payout details
                  </Button>
                </CardContent>
              </Card>
            )}
            {hasAccepted && payoutState.hasDetails === true && (
              <Card elevation={0} sx={cardSx}>
                <CardContent
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    justifyContent: 'space-between',
                    gap: 2,
                    p: { xs: 2.5, md: 3 },
                    '&:last-child': { pb: { xs: 2.5, md: 3 } },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                    <Chip
                      label="Payout details set up"
                      color="success"
                      sx={{ '& .MuiChip-label': { color: '#FFFFFF !important' } }}
                    />
                    {payoutState.details && (
                      <Typography sx={{ color: '#4B5563', fontSize: '0.875rem' }}>
                        Account ending in {payoutState.details.accountLast4}
                      </Typography>
                    )}
                  </Box>
                  <Button variant="outlined" onClick={() => setPayoutFormOpen(true)} sx={{ flexShrink: 0 }}>
                    Update
                  </Button>
                </CardContent>
              </Card>
            )}
            {applications.map((application) => (
              <ApplicationCard
                key={application.id}
                application={application}
                payment={paymentStatuses[application.id]}
              />
            ))}
          </Box>
        )}
      </Box>
      <PayoutForm
        open={payoutFormOpen}
        existing={payoutState.details}
        onClose={() => setPayoutFormOpen(false)}
        onSaved={handlePayoutSaved}
      />
    </Layout>
  );
}

function ApplicationCard({ application, payment }: { application: Application; payment?: Payment }) {
  const status = STATUS_STYLES[application.status];

  return (
    <Card elevation={0} sx={cardSx}>
      <CardContent
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1.75,
          p: { xs: 2.5, md: 3 },
          '&:last-child': { pb: { xs: 2.5, md: 3 } },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'center' },
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              component={RouterLink}
              to={`/postings/${application.postingId}`}
              sx={{
                display: 'inline-block',
                fontWeight: 700,
                color: '#111827',
                mb: 0.5,
                textDecoration: 'none',
                '&:hover': { color: '#1B4D3E', textDecoration: 'underline' },
              }}
            >
              {application.postingTitle}
            </Typography>
            <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', mb: 1 }}>
              Applied {formatRelativeTime(application.createdAt).toLowerCase()}
            </Typography>
            {application.status !== 'ACCEPTED' && application.shortNote && (
              <Typography sx={{ color: '#4B5563', whiteSpace: 'pre-wrap' }}>
                {application.shortNote}
              </Typography>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
            <Chip
              label={status.label}
              color={status.color}
              sx={
                application.status === 'ACCEPTED' || application.status === 'DECLINED'
                  ? { '& .MuiChip-label': { color: '#FFFFFF !important' } }
                  : undefined
              }
            />
            {/* US-39: the applicant sees the payment status 'held' once the poster pays. */}
            {application.status === 'ACCEPTED' && payment?.status === 'HELD' && (
              <Chip
                label="Payment held"
                color="success"
                sx={{ '& .MuiChip-label': { color: '#FFFFFF !important' } }}
              />
            )}
            {/* US-41: the applicant sees the payment status 'released' once the poster marks the project complete. */}
            {application.status === 'ACCEPTED' && payment?.status === 'RELEASED' && (
              <Chip
                label="Payment released"
                color="success"
                sx={{ '& .MuiChip-label': { color: '#FFFFFF !important' } }}
              />
            )}
            {/* US-47 (and US-38): the applicant sees the payment went back to the poster. */}
            {application.status === 'ACCEPTED' && payment?.status === 'REFUNDED' && (
              <Chip label="Payment refunded" />
            )}
            <Typography
              aria-live="polite"
              sx={{
                // Visually hidden. In sx a bare 1 means 100%, so the sizes must be strings.
                position: 'absolute',
                width: '1px',
                height: '1px',
                p: 0,
                m: '-1px',
                overflow: 'hidden',
                clip: 'rect(0, 0, 0, 0)',
                whiteSpace: 'nowrap',
                border: 0,
              }}
            >
              {status.description}
            </Typography>
          </Box>
        </Box>

        {/* US-15 AC3: the poster's contact appears once the application is accepted */}
        {application.status === 'ACCEPTED' && application.posterEmail && (
          <Box
            role="group"
            aria-label="Poster contact information"
            sx={{
              width: '100%',
              px: { xs: 1.75, sm: 2 },
              py: 1.5,
              borderRadius: '10px',
              backgroundColor: '#F3F8F5',
              border: '1px solid #D1E7DD',
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: { xs: 'flex-start', sm: 'center' },
              justifyContent: 'space-between',
              gap: 1,
            }}
          >
            <Box>
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#047857', mb: 0.25 }}>
                Contact the poster
              </Typography>
              <Typography sx={{ fontWeight: 600, color: '#111827', fontSize: '0.9rem' }}>
                {application.posterName}
              </Typography>
            </Box>
            <Link
              href={`mailto:${application.posterEmail}`}
              sx={{
                color: '#1B4D3E',
                fontSize: '0.9rem',
                fontWeight: 600,
                overflowWrap: 'anywhere',
              }}
            >
              {application.posterEmail}
            </Link>
          </Box>
        )}

        {/* US-32: the accepted applicant answers the booking and follows the work on the project */}
        {application.status === 'ACCEPTED' && (
          <Button
            component={RouterLink}
            to={`/applications/${application.id}/project`}
            variant="contained"
            disableElevation
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              backgroundColor: '#1B4D3E',
              '&:hover': { backgroundColor: '#163F33' },
            }}
          >
            Open project
          </Button>
        )}
        {application.status === 'ACCEPTED' && application.completedAt && (
          <ReviewForm
            applicationId={application.id}
            revieweeName={application.posterName || 'the poster'}
          />
        )}
      </CardContent>
    </Card>
  );
}