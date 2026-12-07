import { useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBackRounded';
import Layout from '../components/Layout';
import { apiErrorMessage } from '../lib/api';
import { projectService } from '../services/projectService';
import type { Booking, Milestone, Project, ProposeBookingInput } from '../types';
import { moneyError, notPastDateError, requiredError } from '../lib/validation';
import { formatCalendarDate, localIsoDate } from '../utils/formatters';
import MilestoneList from '../components/MilestoneList';

/**
 * US-32 Confirm a Booking: the project a poster shares with the applicant they accepted. The
 * poster sends the agreed work; the applicant confirms it (the project is then in progress) or
 * declines it, after which the poster can send a new one.
 */
const cardSx = { border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' };

const STATUS_LABELS: Record<Project['status'], string> = {
  AWAITING_BOOKING: 'Awaiting booking',
  BOOKING_PROPOSED: 'Booking sent',
  IN_PROGRESS: 'In progress',
  IN_DISPUTE: 'In dispute',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

const BOOKING_TO_PROJECT_STATUS: Record<Booking['status'], Project['status']> = {
  PROPOSED: 'BOOKING_PROPOSED',
  CONFIRMED: 'IN_PROGRESS',
  DECLINED: 'AWAITING_BOOKING',
  IN_DISPUTE: 'IN_DISPUTE',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

/** The project as it stands once its latest booking is the given one. */
function withBooking(project: Project, booking: Booking): Project {
  return { ...project, booking, status: BOOKING_TO_PROJECT_STATUS[booking.status] };
}

export default function ProjectPage() {
  const { applicationId = '' } = useParams<{ applicationId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    projectService
      .getProject(applicationId)
      .then((data) => {
        if (active) setProject(data);
      })
      .catch((err) => {
        if (active) setError(apiErrorMessage(err, 'Could not load this project. Please try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applicationId]);

  const updateBooking = (booking: Booking) => setProject((prev) => (prev ? withBooking(prev, booking) : prev));
  const updateMilestones = (milestones: Milestone[]) =>
    setProject((prev) => (prev ? { ...prev, milestones } : prev));

  return (
    <Layout>
      <Box sx={{ maxWidth: 760 }}>
        {project && (
          <Button
            component={RouterLink}
            to={`/postings/${project.postingId}`}
            startIcon={<ArrowBackIcon />}
            sx={{ color: '#1B4D3E', textTransform: 'none', fontWeight: 600, mb: 2, px: 0 }}
          >
            Back to posting
          </Button>
        )}

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}

        {!loading && error && <Alert severity="error">{error}</Alert>}

        {!loading && project && (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 0.5 }}>
              <Typography variant="h4" component="h1" sx={{ fontWeight: 800, color: '#111827' }}>
                {project.postingTitle}
              </Typography>
              <Chip
                label={STATUS_LABELS[project.status]}
                color={project.status === 'IN_PROGRESS' ? 'success' : project.status === 'IN_DISPUTE' ? 'warning' : 'default'}
                size="small"
                sx={project.status === 'IN_PROGRESS' ? { '& .MuiChip-label': { color: '#FFFFFF !important' } } : undefined}
              />
            </Box>
            <Typography sx={{ color: '#374151', mb: 3 }}>
              Project with {project.viewerRole === 'POSTER' ? project.applicantName : project.posterName}
            </Typography>

            <BookingSection project={project} onBooking={updateBooking} />
            <MilestoneSection project={project} onMilestones={updateMilestones} />
            <CompleteProjectSection project={project} onProject={setProject} />
            <CancellationSection project={project} onProject={setProject} />
          </>
        )}
      </Box>
    </Layout>
  );
}

function BookingSection({ project, onBooking }: { project: Project; onBooking: (booking: Booking) => void }) {
  const { booking, viewerRole } = project;
  const isPoster = viewerRole === 'POSTER';
  const declined = booking?.status === 'DECLINED';

  return (
    <Card elevation={0} sx={cardSx}>
      <CardContent sx={{ p: { xs: 2.5, md: 3 }, '&:last-child': { pb: { xs: 2.5, md: 3 } } }}>
        <Typography variant="h6" component="h2" sx={{ fontWeight: 700, color: '#111827', mb: 2 }}>
          Booking
        </Typography>

        {booking && !declined && <BookingSummary booking={booking} />}

        {booking?.status === 'PROPOSED' &&
          (isPoster ? (
            <Alert severity="info" sx={{ mt: 2, borderRadius: '10px' }}>
              Waiting for {project.applicantName} to confirm
            </Alert>
          ) : (
            <AnswerBooking booking={booking} onBooking={onBooking} />
          ))}

        {booking?.status === 'CONFIRMED' && <RaiseDispute booking={booking} onBooking={onBooking} />}

        {booking?.status === 'IN_DISPUTE' && (
          <DisputeSection project={project} booking={booking} onBooking={onBooking} />
        )}

        {booking?.disputeOutcome && <DisputeDecision project={project} booking={booking} />}

        {declined &&
          (isPoster ? (
            <Alert severity="warning" sx={{ mb: 2, borderRadius: '10px' }}>
              {project.applicantName} declined the last booking. Send a new one below.
            </Alert>
          ) : (
            <Alert severity="info" sx={{ borderRadius: '10px' }}>
              You declined this booking. {project.posterName} can send a new one.
            </Alert>
          ))}

        {isPoster && (!booking || declined) && (
          <ProposeBookingForm applicationId={project.applicationId} onBooking={onBooking} />
        )}

        {!isPoster && !booking && (
          <Typography sx={{ color: '#6B7280' }}>
            {project.posterName} hasn&apos;t sent a booking yet. You&apos;ll be notified when they do.
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

/** US-33: the milestones the confirmed booking is broken into. */
function MilestoneSection({
  project,
  onMilestones,
}: {
  project: Project;
  onMilestones: (milestones: Milestone[]) => void;
}) {
  return (
    <Card elevation={0} sx={{ ...cardSx, mt: 2.5 }}>
      <CardContent sx={{ p: { xs: 2.5, md: 3 }, '&:last-child': { pb: { xs: 2.5, md: 3 } } }}>
        <Typography variant="h6" component="h2" sx={{ fontWeight: 700, color: '#111827', mb: 2 }}>
          Milestones
        </Typography>
        {project.status === 'IN_PROGRESS' || project.status === 'IN_DISPUTE' ? (
          <MilestoneList
            applicationId={project.applicationId}
            milestones={project.milestones}
            onChange={onMilestones}
            canMarkDone={project.viewerRole === 'APPLICANT'}
            canReview={project.viewerRole === 'POSTER'}
          />
        ) : project.status === 'COMPLETED' || project.status === 'CANCELLED' ? (
          <ClosedMilestones milestones={project.milestones} />
        ) : (
          <Typography sx={{ color: '#6B7280' }}>Milestones can be added once the booking is confirmed.</Typography>
        )}
      </CardContent>
    </Card>
  );
}

const CLOSED_MILESTONE_LABELS: Record<Milestone['status'], string> = {
  TO_DO: ' · To do',
  AWAITING_CONFIRMATION: ' · Marked done',
  COMPLETE: ' · Complete',
};

/** A completed or cancelled project's milestones, as they were left. */
function ClosedMilestones({ milestones }: { milestones: Milestone[] }) {
  if (milestones.length === 0) {
    return <Typography sx={{ color: '#6B7280' }}>No milestones were set.</Typography>;
  }
  return (
    <Stack component="ul" spacing={1} aria-label="Milestones" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {milestones.map((milestone) => (
        <Box component="li" key={milestone.id} sx={{ display: 'flex', gap: 1.5, alignItems: 'baseline', flexWrap: 'wrap' }}>
          <Typography sx={{ color: '#111827', fontWeight: 600 }}>{milestone.title}</Typography>
          <Typography sx={{ color: '#6B7280', fontSize: '0.875rem' }}>
            Due {formatCalendarDate(milestone.dueDate)}
            {CLOSED_MILESTONE_LABELS[milestone.status]}
          </Typography>
        </Box>
      ))}
    </Stack>
  );
}

/**
 * US-36 Complete a Project: the poster marks an in-progress project complete once every milestone,
 * if there are any, is complete. Any held payment is then released to the applicant (US-41). The
 * server names the milestones still open when it refuses; they are listed here up front too.
 */
function CompleteProjectSection({ project, onProject }: { project: Project; onProject: (project: Project) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (project.status === 'COMPLETED') {
    return (
      <Alert severity="success" sx={{ mt: 2.5, borderRadius: '10px' }}>
        This project is complete.
      </Alert>
    );
  }
  if (project.status !== 'IN_PROGRESS' || project.viewerRole !== 'POSTER') {
    return null;
  }

  const open = project.milestones.filter((milestone) => milestone.status !== 'COMPLETE');

  async function complete() {
    setBusy(true);
    setError('');
    try {
      onProject(await projectService.completeProject(String(project.applicationId)));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not complete the project. Please try again.'));
    }
    setBusy(false);
  }

  return (
    <Card elevation={0} sx={{ ...cardSx, mt: 2.5 }}>
      <CardContent sx={{ p: { xs: 2.5, md: 3 }, '&:last-child': { pb: { xs: 2.5, md: 3 } } }}>
        <Typography variant="h6" component="h2" sx={{ fontWeight: 700, color: '#111827', mb: 2 }}>
          Complete project
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Typography sx={{ color: '#374151', mb: 1.5 }}>
          {open.length > 0
            ? `Still open: ${open.map((milestone) => milestone.title).join(', ')}`
            : 'When the work is done, mark the project complete. Any payment held for it is released to the applicant.'}
        </Typography>
        <Button variant="contained" disableElevation disabled={busy} onClick={() => void complete()} sx={primaryButtonSx}>
          Mark project complete
        </Button>
      </CardContent>
    </Card>
  );
}

/**
 * US-38 Cancel a Booking: either person asks to cancel an in-progress project with a reason, and
 * the other agrees (the project is cancelled and any held payment refunded) or keeps it going. A
 * completed project has no cancel option.
 */
function CancellationSection({ project, onProject }: { project: Project; onProject: (project: Project) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { cancellation, viewerRole, status } = project;
  const otherName = viewerRole === 'POSTER' ? project.applicantName : project.posterName;
  const applicationId = String(project.applicationId);

  async function answer(agree: boolean) {
    setBusy(true);
    setError('');
    try {
      onProject(
        agree
          ? await projectService.agreeToCancellation(applicationId)
          : await projectService.declineCancellation(applicationId),
      );
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not answer the request. Please try again.'));
    }
    setBusy(false);
  }

  if (status === 'CANCELLED') {
    return (
      <Alert severity="info" sx={{ mt: 2.5, borderRadius: '10px' }}>
        This project was cancelled. Any payment held for it is refunded to the poster.
      </Alert>
    );
  }
  if (status !== 'IN_PROGRESS') {
    return null;
  }

  return (
    <Card elevation={0} sx={{ ...cardSx, mt: 2.5 }}>
      <CardContent sx={{ p: { xs: 2.5, md: 3 }, '&:last-child': { pb: { xs: 2.5, md: 3 } } }}>
        <Typography variant="h6" component="h2" sx={{ fontWeight: 700, color: '#111827', mb: 2 }}>
          Cancel project
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {!cancellation && <RequestCancellationForm applicationId={applicationId} onProject={onProject} />}

        {cancellation && cancellation.requestedBy === viewerRole && (
          <Alert severity="info" sx={{ borderRadius: '10px' }}>
            You asked to cancel. Waiting for {otherName} to answer.
          </Alert>
        )}

        {cancellation && cancellation.requestedBy !== viewerRole && (
          <>
            <Alert severity="warning" sx={{ borderRadius: '10px', mb: 2 }}>
              <Typography sx={{ fontWeight: 600 }}>{otherName} asked to cancel this project.</Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{cancellation.reason}</Typography>
            </Alert>
            <Stack direction="row" spacing={1.5}>
              <Button variant="outlined" color="error" disabled={busy} onClick={() => void answer(true)} sx={{ textTransform: 'none' }}>
                Agree to cancel
              </Button>
              <Button variant="contained" disableElevation disabled={busy} onClick={() => void answer(false)} sx={primaryButtonSx}>
                Keep project going
              </Button>
            </Stack>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function RequestCancellationForm({ applicationId, onProject }: { applicationId: string; onProject: (project: Project) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  if (!open) {
    return (
      <Box>
        <Typography sx={{ color: '#374151', mb: 1.5 }}>
          If plans change, ask to cancel. The other person is asked to agree before anything changes.
        </Typography>
        <Button variant="outlined" color="error" onClick={() => setOpen(true)} sx={{ textTransform: 'none' }}>
          Cancel project
        </Button>
      </Box>
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!reason.trim()) {
      setReasonError('Give a short reason');
      return;
    }
    setReasonError('');
    setSending(true);
    setError('');
    try {
      onProject(await projectService.requestCancellation(applicationId, reason.trim()));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not send the request. Please try again.'));
      setSending(false);
    }
  }

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Reason for cancelling"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={Boolean(reasonError)}
        helperText={reasonError}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        fullWidth
      />
      <Stack direction="row" spacing={1.5}>
        <Button type="submit" variant="contained" color="error" disableElevation disabled={sending} sx={{ textTransform: 'none' }}>
          {sending ? 'Sending…' : 'Send request'}
        </Button>
        <Button disabled={sending} onClick={() => setOpen(false)} sx={{ textTransform: 'none', color: '#374151' }}>
          Never mind
        </Button>
      </Stack>
    </Box>
  );
}

function BookingSummary({ booking }: { booking: Booking }) {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 1 }}>
      <Term>Scope</Term>
      <Detail>{booking.scope}</Detail>
      <Term>Due</Term>
      <Detail>{formatCalendarDate(booking.dueDate)}</Detail>
      <Term>Amount</Term>
      <Detail>{booking.amount == null ? 'Not paying through PeerWork' : `$${booking.amount.toFixed(2)}`}</Detail>
    </Box>
  );
}

function Term({ children }: { children: string }) {
  return (
    <Typography component="dt" sx={{ color: '#6B7280', fontSize: '0.875rem', fontWeight: 600 }}>
      {children}
    </Typography>
  );
}

function Detail({ children }: { children: string }) {
  return (
    <Typography component="dd" sx={{ m: 0, color: '#111827', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {children}
    </Typography>
  );
}

/** US-42 AC1: either party raises a dispute about the held payment. */
function RaiseDispute({ booking, onBooking }: { booking: Booking; onBooking: (booking: Booking) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!reason.trim()) {
      setFieldError('Reason is required');
      return;
    }
    setBusy(true);
    setError('');
    try {
      onBooking(await projectService.raiseDispute(booking.id, { reason: reason.trim() }));
    } catch (err) {
      const serverErrors = axios.isAxiosError(err) ? err.response?.data?.fieldErrors : undefined;
      if (serverErrors && typeof serverErrors === 'object' && serverErrors.reason) {
        setFieldError(serverErrors.reason as string);
      } else {
        setError(apiErrorMessage(err, 'Could not raise the dispute. Please try again.'));
      }
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Box sx={{ mt: 2.5 }}>
        <Button variant="outlined" color="error" onClick={() => setOpen(true)} sx={{ textTransform: 'none' }}>
          Raise a dispute
        </Button>
      </Box>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography sx={{ color: '#374151' }}>
        Say what went wrong with the work or the payment. The payment stays held until an administrator decides.
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Reason for the dispute"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={Boolean(fieldError)}
        helperText={fieldError}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        multiline
        minRows={3}
        fullWidth
      />
      <Box>
        <Button type="submit" variant="contained" color="error" disableElevation disabled={busy} sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}>
          {busy ? 'Raising…' : 'Raise dispute'}
        </Button>
      </Box>
    </Box>
  );
}

/**
 * US-47 AC3: an administrator decided the dispute. Both students see where the payment went, the
 * administrator's note, and the reason the dispute was raised for.
 */
function DisputeDecision({ project, booking }: { project: Project; booking: Booking }) {
  const released = booking.disputeOutcome === 'RELEASE';
  const receiverRole = released ? 'APPLICANT' : 'POSTER';
  const receiver =
    project.viewerRole === receiverRole ? 'you' : released ? project.applicantName : project.posterName;
  const raisedByName = booking.disputeRaisedByRole === 'POSTER' ? project.posterName : project.applicantName;

  return (
    <Box component="section" aria-label="Dispute decision" sx={{ mt: 2.5 }}>
      <Alert severity={released ? 'success' : 'info'} sx={{ mb: 2, borderRadius: '10px' }}>
        {`An administrator decided this dispute. The payment was ${released ? 'released' : 'refunded'} to ${receiver}.`}
      </Alert>
      {booking.disputeDecisionNote && (
        <Box sx={{ mb: 1.5 }}>
          <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', fontWeight: 600 }}>Administrator&apos;s note</Typography>
          <Typography sx={{ color: '#111827', whiteSpace: 'pre-wrap' }}>{booking.disputeDecisionNote}</Typography>
        </Box>
      )}
      {booking.disputeReason && (
        <Box>
          <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', fontWeight: 600 }}>Dispute raised by {raisedByName}</Typography>
          <Typography sx={{ color: '#111827', whiteSpace: 'pre-wrap' }}>{booking.disputeReason}</Typography>
        </Box>
      )}
    </Box>
  );
}

/** US-42 AC2: an open dispute, its reason, and the other side's account. */
function DisputeSection({
  project,
  booking,
  onBooking,
}: {
  project: Project;
  booking: Booking;
  onBooking: (booking: Booking) => void;
}) {
  const raisedByName = booking.disputeRaisedByRole === 'POSTER' ? project.posterName : project.applicantName;
  const respondedByName = booking.disputeRespondedByRole === 'POSTER' ? project.posterName : project.applicantName;
  const canRespond = booking.disputeRaisedByRole !== project.viewerRole && !booking.disputeResponse;

  return (
    <Box sx={{ mt: 2.5 }}>
      <Alert severity="warning" sx={{ borderRadius: '10px' }}>
        This project is in dispute. The payment stays held until an administrator decides.
      </Alert>
      <Box sx={{ mt: 2 }}>
        <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', fontWeight: 600 }}>Dispute raised by {raisedByName}</Typography>
        <Typography sx={{ color: '#111827', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {booking.disputeReason}
        </Typography>
      </Box>
      {booking.disputeResponse && (
        <Box sx={{ mt: 2 }}>
          <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', fontWeight: 600 }}>
            {respondedByName}&apos;s account
          </Typography>
          <Typography sx={{ color: '#111827', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {booking.disputeResponse}
          </Typography>
        </Box>
      )}
      {canRespond && <RespondDispute booking={booking} onBooking={onBooking} />}
    </Box>
  );
}

function RespondDispute({ booking, onBooking }: { booking: Booking; onBooking: (booking: Booking) => void }) {
  const [response, setResponse] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!response.trim()) {
      setFieldError('Response is required');
      return;
    }
    setBusy(true);
    setError('');
    try {
      onBooking(await projectService.respondToDispute(booking.id, { response: response.trim() }));
    } catch (err) {
      const serverErrors = axios.isAxiosError(err) ? err.response?.data?.fieldErrors : undefined;
      if (serverErrors && typeof serverErrors === 'object' && serverErrors.response) {
        setFieldError(serverErrors.response as string);
      } else {
        setError(apiErrorMessage(err, 'Could not add your account. Please try again.'));
      }
      setBusy(false);
    }
  }

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Your account"
        value={response}
        onChange={(e) => setResponse(e.target.value)}
        error={Boolean(fieldError)}
        helperText={fieldError}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        multiline
        minRows={3}
        fullWidth
      />
      <Box>
        <Button type="submit" variant="contained" disableElevation disabled={busy} sx={primaryButtonSx}>
          {busy ? 'Adding…' : 'Add your account'}
        </Button>
      </Box>
    </Box>
  );
}

function AnswerBooking({ booking, onBooking }: { booking: Booking; onBooking: (booking: Booking) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function answer(confirm: boolean) {
    setBusy(true);
    setError('');
    try {
      onBooking(
        confirm ? await projectService.confirmBooking(booking.id) : await projectService.declineBooking(booking.id),
      );
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not answer this booking. Please try again.'));
      setBusy(false);
    }
  }

  return (
    <Box sx={{ mt: 2.5 }}>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Stack direction="row" spacing={1.5}>
        <Button variant="contained" disableElevation disabled={busy} onClick={() => void answer(true)} sx={primaryButtonSx}>
          Confirm booking
        </Button>
        <Button variant="outlined" color="error" disabled={busy} onClick={() => void answer(false)} sx={{ textTransform: 'none' }}>
          Decline
        </Button>
      </Stack>
    </Box>
  );
}

type FieldErrors = Partial<Record<'scope' | 'dueDate' | 'amount', string>>;

function ProposeBookingForm({ applicationId, onBooking }: { applicationId: number; onBooking: (booking: Booking) => void }) {
  const [scope, setScope] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [payThroughPeerWork, setPayThroughPeerWork] = useState(false);
  const [amount, setAmount] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [today] = useState(() => localIsoDate(new Date()));

  // The server's booking rules (US-32): a scope, a due date from today on, and a money amount if paying.
  function validate(): FieldErrors {
    const errors: FieldErrors = {
      scope: requiredError(scope, 'Scope is required'),
      dueDate: notPastDateError(dueDate, today),
      amount: payThroughPeerWork ? moneyError(amount, 'Agreed amount') : '',
    };
    return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const input: ProposeBookingInput = { scope: scope.trim(), dueDate };
    if (payThroughPeerWork) input.amount = Number(amount);

    setSending(true);
    setError('');
    try {
      onBooking(await projectService.proposeBooking(String(applicationId), input));
    } catch (err) {
      const serverErrors = axios.isAxiosError(err) ? err.response?.data?.fieldErrors : undefined;
      if (serverErrors && typeof serverErrors === 'object') {
        setFieldErrors(serverErrors as FieldErrors);
      } else {
        setError(apiErrorMessage(err, 'Could not send the booking. Please try again.'));
      }
      setSending(false);
    }
  }

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography sx={{ color: '#374151' }}>
        Set out the work you agreed on. The applicant is notified and asked to confirm.
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Agreed scope"
        value={scope}
        onChange={(e) => setScope(e.target.value)}
        error={Boolean(fieldErrors.scope)}
        helperText={fieldErrors.scope}
        slotProps={{ htmlInput: { maxLength: 5000 } }}
        multiline
        minRows={3}
        fullWidth
      />
      <TextField
        label="Due date"
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
        error={Boolean(fieldErrors.dueDate)}
        helperText={fieldErrors.dueDate}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today } }}
        sx={{ maxWidth: 240 }}
      />
      <FormControlLabel
        control={<Checkbox checked={payThroughPeerWork} onChange={(e) => setPayThroughPeerWork(e.target.checked)} />}
        label="Pay through PeerWork"
      />
      {payThroughPeerWork && (
        <TextField
          label="Agreed amount ($)"
          value={amount}
          onChange={(e) => {
            // Dollars and cents only: any other change is ignored.
            if (/^\d{0,8}(\.\d{0,2})?$/.test(e.target.value)) setAmount(e.target.value);
          }}
          error={Boolean(fieldErrors.amount)}
          helperText={fieldErrors.amount}
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          sx={{ maxWidth: 240 }}
        />
      )}
      <Box>
        <Button type="submit" variant="contained" disableElevation disabled={sending} sx={primaryButtonSx}>
          {sending ? 'Sending…' : 'Send booking'}
        </Button>
      </Box>
    </Box>
  );
}

const primaryButtonSx = {
  borderRadius: '8px',
  textTransform: 'none',
  fontWeight: 600,
  backgroundColor: '#1B4D3E',
  '&:hover': { backgroundColor: '#163F33' },
};
