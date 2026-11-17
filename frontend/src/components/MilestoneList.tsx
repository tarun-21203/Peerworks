import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { Alert, Box, Button, Chip, Stack, TextField, Typography } from '@mui/material';
import { apiErrorMessage } from '../lib/api';
import { projectService } from '../services/projectService';
import type { Milestone, MilestoneInput } from '../types';
import { formatCalendarDate, localIsoDate } from '../utils/formatters';

/**
 * US-33 Set Milestones: the poster and the accepted applicant break the confirmed booking into
 * milestones with due dates, and change or remove them while they are still to do.
 */
const STATUS_LABELS: Record<Milestone['status'], string> = {
  TO_DO: 'To do',
  AWAITING_CONFIRMATION: 'Awaiting confirmation',
};

type FieldErrors = Partial<Record<keyof MilestoneInput, string>>;

function validate(input: MilestoneInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.title.trim()) errors.title = 'Title is required';
  if (!input.dueDate) errors.dueDate = 'Due date is required';
  return errors;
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
}

export default function MilestoneList({ applicationId, milestones, onChange, canMarkDone }: MilestoneListProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [error, setError] = useState('');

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
                  marking={markingId === milestone.id}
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
  marking,
}: {
  milestone: Milestone;
  onEdit: () => void;
  onRemove: () => void;
  onMarkDone?: () => void;
  marking: boolean;
}) {
  const changeable = milestone.status === 'TO_DO';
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
      </Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
        <Chip
          label={STATUS_LABELS[milestone.status]}
          size="small"
          color={milestone.status === 'TO_DO' ? 'default' : 'warning'}
        />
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
    const errors = validate(input);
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
    const errors = validate(input);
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
