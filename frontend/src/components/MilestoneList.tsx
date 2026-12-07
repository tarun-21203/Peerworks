import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { Alert, Box, Button, Chip, Stack, TextField, Typography } from '@mui/material';
import { apiErrorMessage } from '../lib/api';
import { projectService } from '../services/projectService';
import type { Milestone, MilestoneInput } from '../types';
import { firstError, maxLengthError, notPastDateError, requiredError } from '../lib/validation';
import { formatCalendarDate, localIsoDate } from '../utils/formatters';

/**
 * US-33 Set Milestones: the poster and the accepted applicant break the confirmed booking into
 * milestones with due dates, and change or remove them while they are still to do. US-34: the
 * applicant marks one done; US-35: the poster confirms it complete or sends it back with a note.
 */
const STATUS_LABELS: Record<Milestone['status'], string> = {
  TO_DO: 'To do',
  AWAITING_CONFIRMATION: 'Awaiting confirmation',
  COMPLETE: 'Complete',
};

const STATUS_COLORS: Record<Milestone['status'], 'default' | 'warning' | 'success'> = {
  TO_DO: 'default',
  AWAITING_CONFIRMATION: 'warning',
  COMPLETE: 'success',
};

const NOTE_MAX = 500;

type FieldErrors = Partial<Record<keyof MilestoneInput, string>>;

const TITLE_MAX = 200;

/** The server's milestone rules (US-33): a title of up to 200 characters and a due date from today on. */
function validate(input: MilestoneInput, today: string): FieldErrors {
  const errors: FieldErrors = {
    title: firstError(requiredError(input.title, 'Title is required'), maxLengthError(input.title, TITLE_MAX, 'Title')),
    dueDate: notPastDateError(input.dueDate, today),
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors;
}

/** Field errors from a 400, so the missing items are named whichever side caught them. */
function serverFieldErrors(err: unknown): FieldErrors | null {
  const errors = axios.isAxiosError(err) ? err.response?.data?.fieldErrors : undefined;
  return errors && typeof errors === 'object' ? (errors as FieldErrors) : null;
}

function sortByDueDate(milestones: Milestone[]): Milestone[] {
  return [...milestones].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id);
}

interface MilestoneListProps {
  applicationId: number;
  milestones: Milestone[];
  onChange: (milestones: Milestone[]) => void;
  // US-34: only the accepted applicant marks a milestone done.
  canMarkDone: boolean;
  // US-35: only the poster confirms or sends back a finished milestone.
  canReview: boolean;
}

export default function MilestoneList({
  applicationId,
  milestones,
  onChange,
  canMarkDone,
  canReview,
}: MilestoneListProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [sendingBackId, setSendingBackId] = useState<number | null>(null);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const put = (updated: Milestone) => onChange(milestones.map((m) => (m.id === updated.id ? updated : m)));

  async function confirm(milestone: Milestone) {
    setMarkingId(milestone.id);
    setError('');
    try {
      put(await projectService.confirmMilestone(milestone.id));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not confirm this milestone. Please try again.'));
    } finally {
      setMarkingId(null);
    }
  }

  async function markDone(milestone: Milestone) {
    setMarkingId(milestone.id);
    setError('');
    try {
      const updated = await projectService.markMilestoneDone(milestone.id);
      onChange(milestones.map((m) => (m.id === updated.id ? updated : m)));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not mark this milestone done. Please try again.'));
    } finally {
      setMarkingId(null);
    }
  }

  async function remove(milestone: Milestone) {
    setError('');
    try {
      await projectService.deleteMilestone(milestone.id);
      onChange(milestones.filter((m) => m.id !== milestone.id));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not remove this milestone. Please try again.'));
    }
  }

  const replace = (updated: Milestone) => {
    onChange(sortByDueDate(milestones.map((m) => (m.id === updated.id ? updated : m))));
    setEditingId(null);
  };

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {milestones.length === 0 ? (
        <Typography sx={{ color: '#6B7280', mb: 2 }}>No milestones yet.</Typography>
      ) : (
        <Box
          component="ul"
          aria-label="Milestones"
          sx={{ listStyle: 'none', m: 0, mb: 2.5, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}
        >
          {milestones.map((milestone) => (
            <Box
              component="li"
              key={milestone.id}
              sx={{ border: '1px solid #E5E7EB', borderRadius: '10px', px: 2, py: 1.5 }}
            >
              {editingId === milestone.id ? (
                <EditMilestoneForm milestone={milestone} onSaved={replace} onCancel={() => setEditingId(null)} />
              ) : (
                <MilestoneRow
                  milestone={milestone}
                  onEdit={() => setEditingId(milestone.id)}
                  onRemove={() => void remove(milestone)}
                  onMarkDone={canMarkDone ? () => void markDone(milestone) : undefined}
                  onConfirm={canReview ? () => void confirm(milestone) : undefined}
                  onSendBack={canReview ? () => setSendingBackId(milestone.id) : undefined}
                  marking={markingId === milestone.id}
                />
              )}
              {sendingBackId === milestone.id && (
                <SendBackForm
                  milestone={milestone}
                  onSent={(updated) => {
                    put(updated);
                    setSendingBackId(null);
                  }}
                  onCancel={() => setSendingBackId(null)}
                />
              )}
            </Box>
          ))}
        </Box>
      )}

      <AddMilestoneForm
        applicationId={applicationId}
        onAdded={(added) => onChange(sortByDueDate([...milestones, added]))}
      />
    </Box>
  );
}

function MilestoneRow({
  milestone,
  onEdit,
  onRemove,
  onMarkDone,
  onConfirm,
  onSendBack,
  marking,
}: {
  milestone: Milestone;
  onEdit: () => void;
  onRemove: () => void;
  onMarkDone?: () => void;
  onConfirm?: () => void;
  onSendBack?: () => void;
  marking: boolean;
}) {
  const changeable = milestone.status === 'TO_DO';
  const awaiting = milestone.status === 'AWAITING_CONFIRMATION';
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'flex-start', sm: 'center' },
        gap: 1.5,
      }}
    >
      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Typography sx={{ fontWeight: 600, color: '#111827', overflowWrap: 'anywhere' }}>{milestone.title}</Typography>
        <Typography sx={{ color: '#6B7280', fontSize: '0.875rem' }}>
          Due {formatCalendarDate(milestone.dueDate)}
        </Typography>
        {changeable && milestone.sendBackNote && (
          <Typography sx={{ color: '#92400E', fontSize: '0.875rem', mt: 0.5, overflowWrap: 'anywhere' }}>
            Sent back: {milestone.sendBackNote}
          </Typography>
        )}
      </Box>
      {/* Wraps onto a second line on the narrowest phones instead of pushing a button off-screen. */}
      <Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Chip
          label={STATUS_LABELS[milestone.status]}
          size="small"
          color={STATUS_COLORS[milestone.status]}
        />
        {awaiting && onConfirm && (
          <>
            <Button
              size="small"
              variant="contained"
              disableElevation
              disabled={marking}
              onClick={onConfirm}
              aria-label={`Confirm ${milestone.title}`}
              sx={primaryButtonSx}
            >
              Confirm
            </Button>
            <Button
              size="small"
              onClick={onSendBack}
              aria-label={`Send back ${milestone.title}`}
              sx={{ textTransform: 'none' }}
            >
              Send back
            </Button>
          </>
        )}
        {changeable && onMarkDone && (
          <Button
            size="small"
            variant="contained"
            disableElevation
            disabled={marking}
            onClick={onMarkDone}
            aria-label={`Mark ${milestone.title} done`}
            sx={primaryButtonSx}
          >
            Mark done
          </Button>
        )}
        {changeable && (
          <>
            <Button size="small" onClick={onEdit} aria-label={`Edit ${milestone.title}`} sx={{ textTransform: 'none' }}>
              Edit
            </Button>
            <Button
              size="small"
              color="error"
              onClick={onRemove}
              aria-label={`Remove ${milestone.title}`}
              sx={{ textTransform: 'none' }}
            >
              Remove
            </Button>
          </>
        )}
      </Stack>
    </Box>
  );
}

/** US-35 AC2: the poster says why the milestone goes back, so the applicant can read it. */
function SendBackForm({
  milestone,
  onSent,
  onCancel,
}: {
  milestone: Milestone;
  onSent: (milestone: Milestone) => void;
  onCancel: () => void;
}) {
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = note.trim();
    if (!trimmed) {
      setNoteError('Note is required');
      return;
    }
    setNoteError('');
    setSaving(true);
    setError('');
    try {
      onSent(await projectService.sendBackMilestone(milestone.id, trimmed));
    } catch (err) {
      const fromServer = axios.isAxiosError(err) ? err.response?.data?.fieldErrors?.note : undefined;
      if (typeof fromServer === 'string') setNoteError(fromServer);
      else setError(apiErrorMessage(err, 'Could not send this milestone back. Please try again.'));
      setSaving(false);
    }
  }

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
      noValidate
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1.5 }}
    >
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Note for the applicant"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={Boolean(noteError)}
        helperText={noteError || `What needs to change (up to ${NOTE_MAX} characters)`}
        slotProps={{ htmlInput: { maxLength: NOTE_MAX } }}
        size="small"
        multiline
        minRows={2}
        fullWidth
      />
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" disableElevation disabled={saving} size="small" sx={primaryButtonSx}>
          Send back
        </Button>
        <Button onClick={onCancel} size="small" sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
      </Stack>
    </Box>
  );
}

function EditMilestoneForm({
  milestone,
  onSaved,
  onCancel,
}: {
  milestone: Milestone;
  onSaved: (milestone: Milestone) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(milestone.title);
  const [dueDate, setDueDate] = useState(milestone.dueDate);
  const [today] = useState(() => localIsoDate(new Date()));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const input = { title: title.trim(), dueDate };
    const errors = validate(input, today);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    setError('');
    try {
      onSaved(await projectService.updateMilestone(milestone.id, input));
    } catch (err) {
      const fromServer = serverFieldErrors(err);
      if (fromServer) setFieldErrors(fromServer);
      else setError(apiErrorMessage(err, 'Could not save this milestone. Please try again.'));
      setSaving(false);
    }
  }

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField
          label="Edit title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={Boolean(fieldErrors.title)}
          helperText={fieldErrors.title}
          size="small"
          fullWidth
        />
        <TextField
          label="Edit due date"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          error={Boolean(fieldErrors.dueDate)}
          helperText={fieldErrors.dueDate}
          size="small"
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today } }}
          sx={{ minWidth: 180 }}
        />
      </Stack>
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" disableElevation disabled={saving} size="small" sx={primaryButtonSx}>
          Save
        </Button>
        <Button onClick={onCancel} size="small" sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
      </Stack>
    </Box>
  );
}

function AddMilestoneForm({ applicationId, onAdded }: { applicationId: number; onAdded: (milestone: Milestone) => void }) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [today] = useState(() => localIsoDate(new Date()));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const input = { title: title.trim(), dueDate };
    const errors = validate(input, today);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    setError('');
    try {
      onAdded(await projectService.addMilestone(String(applicationId), input));
      setTitle('');
      setDueDate('');
    } catch (err) {
      const fromServer = serverFieldErrors(err);
      if (fromServer) setFieldErrors(fromServer);
      else setError(apiErrorMessage(err, 'Could not add this milestone. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField
          label="Milestone title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={Boolean(fieldErrors.title)}
          helperText={fieldErrors.title}
          slotProps={{ htmlInput: { maxLength: 200 } }}
          fullWidth
        />
        <TextField
          label="Milestone due date"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          error={Boolean(fieldErrors.dueDate)}
          helperText={fieldErrors.dueDate}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today } }}
          sx={{ minWidth: 200 }}
        />
      </Stack>
      <Box>
        <Button type="submit" variant="contained" disableElevation disabled={saving} sx={primaryButtonSx}>
          Add milestone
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
