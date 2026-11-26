import { useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined';
import Layout from '../components/Layout';
import PaymentForm from '../components/PaymentForm';
import ReviewForm from '../components/ReviewForm';
import { applicationService } from '../services/applicationService';
import { paymentService } from '../services/paymentService';
import { reviewService } from '../services/reviewService';
import { apiErrorMessage } from '../lib/api';
import type { Application, Payment, ReviewSummary } from '../types';

const cardSx = { border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' };

type ApplicantsResult = {
  postingId: string;
  applicants: Application[];
  error: string;
};

export default function ApplicantsPage() {
  const { id } = useParams<{ id: string }>();
  const invalidPostingId = !id || !/^[1-9]\d*$/.test(id);
  const [result, setResult] = useState<ApplicantsResult | null>(null);
  const [selectedApplicant, setSelectedApplicant] = useState<Application | null>(null);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);
  const [decliningId, setDecliningId] = useState<number | null>(null);
  const [acceptError, setAcceptError] = useState('');
  const [acceptSuccess, setAcceptSuccess] = useState('');
  const [declineError, setDeclineError] = useState('');
  const [declineSuccess, setDeclineSuccess] = useState('');
  const [paymentStatuses, setPaymentStatuses] = useState<Record<number, Payment>>({});
  const [payingApplicant, setPayingApplicant] = useState<Application | null>(null);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [completeError, setCompleteError] = useState('');

  useEffect(() => {
    if (invalidPostingId || !id) return;

    let active = true;
    applicationService
      .getPostingApplications(id)
      .then((data) => {
        if (active) setResult({ postingId: id, applicants: data, error: '' });
      })
      .catch((requestError: unknown) => {
        if (active) {
          setResult({
            postingId: id,
            applicants: [],
            error: apiErrorMessage(requestError, 'Could not load applicants. Please try again.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id, invalidPostingId]);

  const currentResult = result?.postingId === id ? result : null;
  const applicants = currentResult?.applicants ?? [];
  const error = currentResult?.error ?? '';
  const loading = !invalidPostingId && currentResult === null;
  const acceptedApplicantExists = applicants.some((applicant) => applicant.status === 'ACCEPTED');
  const selectedInterests = Array.isArray(selectedApplicant?.applicantInterests)
    ? selectedApplicant.applicantInterests
    : null;

  // US-39: load the escrow status for the accepted applicant, if any.
  useEffect(() => {
    const accepted = applicants.find((applicant) => applicant.status === 'ACCEPTED');
    if (!accepted || paymentStatuses[accepted.id]) return;
    let active = true;
    Promise.resolve(paymentService.getPaymentStatus(accepted.id))
      .then((payment) => {
        if (active) {
          setPaymentStatuses((current) => ({ ...current, [accepted.id]: payment }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applicants, paymentStatuses]);

  const handleAccept = async (applicationId: number) => {
    setAcceptingId(applicationId);
    setAcceptError('');
    setAcceptSuccess('');
    setDeclineError('');
    setDeclineSuccess('');

    try {
      const acceptedApplication = await applicationService.acceptApplication(applicationId);
      setResult((current) =>
        !current || current.postingId !== id
          ? current
          : {
              ...current,
              applicants: current.applicants.map((applicant) =>
                applicant.id === acceptedApplication.id
                  ? acceptedApplication
                  : applicant.status === 'PENDING'
                    ? { ...applicant, status: 'DECLINED' }
                    : applicant,
              ),
            },
      );
      setSelectedApplicant((current) =>
        current?.id === acceptedApplication.id ? acceptedApplication : current,
      );
      setAcceptSuccess(`${acceptedApplication.applicantName} has been accepted.`);
    } catch (requestError: unknown) {
      setAcceptError(
        apiErrorMessage(requestError, 'Could not accept this applicant. Please try again.'),
      );
    } finally {
      setAcceptingId(null);
    }
  };

  const handleDecline = async (applicationId: number) => {
    setDecliningId(applicationId);
    setAcceptError('');
    setAcceptSuccess('');
    setDeclineError('');
    setDeclineSuccess('');

    try {
      const declinedApplication = await applicationService.declineApplication(applicationId);
      setResult((current) =>
        !current || current.postingId !== id
          ? current
          : {
              ...current,
              applicants: current.applicants.map((applicant) =>
                applicant.id === declinedApplication.id ? declinedApplication : applicant,
              ),
            },
      );
      setSelectedApplicant((current) =>
        current?.id === declinedApplication.id ? declinedApplication : current,
      );
      setDeclineSuccess(`${declinedApplication.applicantName} was declined.`);
    } catch (requestError: unknown) {
      setDeclineError(
        apiErrorMessage(requestError, 'Could not decline this applicant. Please try again.'),
      );
    } finally {
      setDecliningId(null);
    }
  };

  // US-41: completion is independent of payment; held payments still release through their existing flow.
  const handleMarkComplete = async (applicationId: number) => {
    setCompletingId(applicationId);
    setCompleteError('');

    try {
      const paymentStatus = paymentStatuses[applicationId]?.status;
      let completedAt: string;
      if (paymentStatus === 'HELD') {
        const payment = await paymentService.markComplete(applicationId);
        setPaymentStatuses((current) => ({ ...current, [applicationId]: payment }));
        completedAt = new Date().toISOString();
      } else {
        const application = await applicationService.markProjectComplete(applicationId);
        if (!application.completedAt) {
          throw new Error('The server did not confirm project completion.');
        }
        completedAt = application.completedAt;
      }
      setResult((current) =>
        !current || current.postingId !== id
          ? current
          : {
              ...current,
              applicants: current.applicants.map((applicant) =>
                applicant.id === applicationId
                  ? { ...applicant, completedAt }
                  : applicant,
              ),
            },
      );
    } catch (requestError: unknown) {
      setCompleteError(
        apiErrorMessage(requestError, 'Could not release the payment. Please try again.'),
      );
    } finally {
      setCompletingId(null);
    }
  };

  return (
    <Layout>
      <Box sx={{ maxWidth: 960 }}>
        <Link
          component={RouterLink}
          to="/my-postings"
          underline="none"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.75,
            color: '#1B4D3E',
            fontWeight: 600,
            mb: 2,
          }}
        >
          <ArrowBackOutlinedIcon fontSize="small" />
          My postings
        </Link>

        <Box sx={{ mb: 3.5 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
            Applicant review
          </Typography>
          {!loading && !error && (
            <Typography sx={{ color: '#374151' }}>
              {applicants.length} {applicants.length === 1 ? 'applicant' : 'applicants'}
            </Typography>
          )}
        </Box>

        {invalidPostingId && <Alert severity="error">Invalid posting.</Alert>}

        {!invalidPostingId && loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}

        {!invalidPostingId && !loading && error && <Alert severity="error">{error}</Alert>}

        {!loading && acceptError && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setAcceptError('')}>
            {acceptError}
          </Alert>
        )}
        {!loading && acceptSuccess && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setAcceptSuccess('')}>
            {acceptSuccess}
          </Alert>
        )}
        {!loading && declineError && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setDeclineError('')}>
            {declineError}
          </Alert>
        )}
        {!loading && declineSuccess && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setDeclineSuccess('')}>
            {declineSuccess}
          </Alert>
        )}
        {!loading && completeError && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setCompleteError('')}>
            {completeError}
          </Alert>
        )}

        {!invalidPostingId && !loading && !error && applicants.length === 0 && (
          <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ fontWeight: 700, color: '#111827', mb: 1 }}>
                No applicants yet
              </Typography>
              <Typography sx={{ color: '#6B7280' }}>
                Applicants will appear here when students apply to this posting.
              </Typography>
            </CardContent>
          </Card>
        )}

        {!invalidPostingId && !loading && !error && applicants.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {applicants.map((applicant) => (
              <Card key={applicant.id} elevation={0} sx={cardSx}>
                <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2.5 }}>
                  <Avatar sx={{ bgcolor: '#E7F0EC', color: '#1B4D3E', fontWeight: 700 }}>
                    {getInitials(applicant.applicantName)}
                  </Avatar>
                  <Box>
                    <Typography sx={{ fontWeight: 700, color: '#111827' }}>
                      {applicant.applicantName}
                    </Typography>
                    <Typography sx={{ color: '#6B7280', fontSize: '0.875rem' }}>
                      {applicant.applicantDepartment || 'Department not provided'}
                    </Typography>
                    {applicant.status === 'ACCEPTED' && applicant.applicantEmail && (
                      <Typography
                        sx={{ color: '#4B5563', fontSize: '0.875rem', fontWeight: 700, mt: 0.5 }}
                      >
                        Contact:{' '}
                        <Link href={`mailto:${applicant.applicantEmail}`} underline="hover">
                          {applicant.applicantEmail}
                        </Link>
                      </Typography>
                    )}
                  </Box>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={{ xs: 1, sm: 2 }}
                    sx={{ ml: 'auto', alignItems: { xs: 'stretch', sm: 'center' } }}
                  >
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={{ xs: 1, sm: 4 }}
                      sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
                    >
                      {applicant.status === 'PENDING' && !acceptedApplicantExists && (
                        <Button
                          variant="contained"
                          disabled={acceptingId !== null || decliningId !== null}
                          onClick={() => void handleAccept(applicant.id)}
                          sx={{ whiteSpace: 'nowrap' }}
                        >
                          {acceptingId === applicant.id ? (
                            <CircularProgress size={20} color="inherit" />
                          ) : (
                            'Accept'
                          )}
                        </Button>
                      )}
                      {applicant.status === 'PENDING' && (
                        <Button
                          variant="contained"
                          disabled={acceptingId !== null || decliningId !== null}
                          onClick={() => void handleDecline(applicant.id)}
                          disableElevation
                          sx={{
                            color: '#FFFFFF',
                            backgroundColor: '#B42318',
                            whiteSpace: 'nowrap',
                            '&:hover': { backgroundColor: '#912018' },
                          }}
                        >
                          {decliningId === applicant.id ? (
                            <CircularProgress size={20} />
                          ) : (
                            'Decline'
                          )}
                        </Button>
                      )}
                      {applicant.status !== 'PENDING' && (
                        <Chip
                          label={getStatusLabel(applicant.status)}
                          color={getStatusColor(applicant.status)}
                          size="small"
                          sx={
                            applicant.status === 'ACCEPTED' || applicant.status === 'DECLINED'
                              ? { '& .MuiChip-label': { color: '#FFFFFF !important' } }
                              : undefined
                          }
                        />
                      )}
                      {/* US-39: the poster pays the agreed amount into escrow for the accepted applicant. */}
                      {/* US-41: once held, the poster releases it by marking the project complete. */}
                      {applicant.status === 'ACCEPTED' &&
                        (paymentStatuses[applicant.id]?.status === 'HELD' ? (
                          <>
                            <Chip
                              label="Payment held"
                              color="success"
                              size="small"
                              sx={{ '& .MuiChip-label': { color: '#FFFFFF !important' } }}
                            />
                            <Button
                              variant="outlined"
                              disabled={completingId !== null}
                              onClick={() => void handleMarkComplete(applicant.id)}
                              sx={{ whiteSpace: 'nowrap' }}
                            >
                              {completingId === applicant.id ? (
                                <CircularProgress size={20} color="inherit" />
                              ) : (
                                'Mark project complete'
                              )}
                            </Button>
                          </>
                        ) : paymentStatuses[applicant.id]?.status === 'REFUNDED' ? (
                          // US-47 (and US-38): the payment went back to the poster; nothing to pay or complete.
                          <Chip label="Payment refunded" size="small" />
                        ) : paymentStatuses[applicant.id]?.status === 'RELEASED' ? (
                          <Chip
                            label="Payment released"
                            color="success"
                            size="small"
                            sx={{ '& .MuiChip-label': { color: '#FFFFFF !important' } }}
                          />
                        ) : applicant.completedAt ? (
                          <Chip
                            label="Project complete"
                            color="success"
                            size="small"
                            sx={{ '& .MuiChip-label': { color: '#FFFFFF !important' } }}
                          />
                        ) : (
                          <>
                            <Button
                              variant="outlined"
                              onClick={() => setPayingApplicant(applicant)}
                              sx={{ whiteSpace: 'nowrap' }}
                            >
                              Pay into escrow
                            </Button>
                            <Button
                              variant="outlined"
                              disabled={completingId !== null}
                              onClick={() => void handleMarkComplete(applicant.id)}
                              sx={{ whiteSpace: 'nowrap' }}
                            >
                              {completingId === applicant.id ? (
                                <CircularProgress size={20} color="inherit" />
                              ) : (
                                'Mark project complete'
                              )}
                            </Button>
                          </>
                        ))}
                    </Stack>
                    {/* US-32: the booking and the work happen on the project with the accepted applicant */}
                    {applicant.status === 'ACCEPTED' && (
                      <Button
                        component={RouterLink}
                        to={`/applications/${applicant.id}/project`}
                        variant="contained"
                        disableElevation
                        aria-label={`Open project with ${applicant.applicantName}`}
                        sx={{ whiteSpace: 'nowrap' }}
                      >
                        Open project
                      </Button>
                    )}
                    {/* US-29: the poster can message any applicant; a decided one opens read-only */}
                    <Button
                      component={RouterLink}
                      to={`/applications/${applicant.id}/messages`}
                      variant="outlined"
                      aria-label={`Message ${applicant.applicantName}`}
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      Message
                    </Button>
                    <Button
                      onClick={() => setSelectedApplicant(applicant)}
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      View details
                    </Button>
                  </Stack>
                </CardContent>
                <ApplicantReviewSummary
                  applicantId={applicant.applicantId}
                  applicantName={applicant.applicantName}
                />
                {applicant.status === 'ACCEPTED' && applicant.completedAt && (
                  <CardContent sx={{ pt: 0 }}>
                    <ReviewForm
                      applicationId={applicant.id}
                      revieweeName={applicant.applicantName}
                    />
                  </CardContent>
                )}
              </Card>
            ))}
          </Box>
        )}
      </Box>

      <Dialog
        open={selectedApplicant !== null}
        onClose={() => setSelectedApplicant(null)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="applicant-details-title"
      >
        {selectedApplicant && (
          <>
            <DialogTitle id="applicant-details-title" sx={{ fontWeight: 700 }}>
              {selectedApplicant.applicantName}
            </DialogTitle>
            <DialogContent dividers>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                Department
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2.5 }}>
                {selectedApplicant.applicantDepartment || 'Department not provided'}
              </Typography>

              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Interests
              </Typography>
              {selectedInterests === null ? (
                <Alert severity="warning" sx={{ mb: 2.5 }}>
                  Applicant interests could not be loaded. Refresh the page to try again.
                </Alert>
              ) : selectedInterests.length > 0 ? (
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2.5 }}>
                  {selectedInterests.map((interest) => (
                    <Chip key={interest.id} label={interest.name} />
                  ))}
                </Box>
              ) : (
                <Typography color="text.secondary" sx={{ mb: 2.5 }}>
                  No interests provided.
                </Typography>
              )}

              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                Bio
              </Typography>
              <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap', mb: 2.5 }}>
                {selectedApplicant.applicantBio || 'No bio provided.'}
              </Typography>

              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                Short note
              </Typography>
              <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                {selectedApplicant.shortNote || 'No note provided.'}
              </Typography>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}>
              <Button onClick={() => setSelectedApplicant(null)}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {payingApplicant && (
        <PaymentForm
          open
          applicationId={payingApplicant.id}
          onClose={() => setPayingApplicant(null)}
          onPaid={(payment) => {
            setPaymentStatuses((current) => ({ ...current, [payingApplicant.id]: payment }));
            setPayingApplicant(null);
          }}
        />
      )}
    </Layout>
  );
}

function ApplicantReviewSummary({
  applicantId,
  applicantName,
}: {
  applicantId: number;
  applicantName: string;
}) {
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    reviewService
      .getUserReviews(applicantId)
      .then((result) => {
        if (active) setSummary(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(apiErrorMessage(requestError, 'Could not load applicant reviews. Please try again.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applicantId]);

  return (
    <CardContent sx={{ pt: 0 }}>
      <Box
        role="group"
        aria-label={`Reviews for ${applicantName}`}
        sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#111827' }}>
          Reviews
        </Typography>
        {loading && <Typography role="status">Loading reviews...</Typography>}
        {!loading && error && <Alert severity="error">{error}</Alert>}
        {!loading && summary && summary.reviewCount === 0 && (
          <Typography color="text.secondary">no reviews yet</Typography>
        )}
        {!loading && summary && summary.reviewCount > 0 && (
          <>
            <Typography>
              Average rating: {summary.averageRating.toFixed(1)} / 5 (
              {summary.reviewCount} {summary.reviewCount === 1 ? 'review' : 'reviews'})
            </Typography>
            <Stack spacing={1}>
              {summary.reviews.map((review) => (
                <Box key={review.id} sx={{ borderLeft: '2px solid #D1E7DD', pl: 1.5 }}>
                  <Typography sx={{ fontWeight: 600, color: '#374151' }}>
                    {review.rating}/5 from {review.reviewerName}
                  </Typography>
                  {review.comment && (
                    <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                      {review.comment}
                    </Typography>
                  )}
                </Box>
              ))}
            </Stack>
          </>
        )}
      </Box>
    </CardContent>
  );
}

function getStatusLabel(status: Application['status']): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function getStatusColor(status: Application['status']): 'default' | 'success' | 'error' {
  if (status === 'ACCEPTED') return 'success';
  if (status === 'DECLINED') return 'error';
  return 'default';
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}