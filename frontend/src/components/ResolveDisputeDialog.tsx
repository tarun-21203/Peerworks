import { useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { apiErrorMessage } from '../lib/api';
import type { DisputeOutcome } from '../services/adminService';

const MAX_NOTE_LENGTH = 500;

type ResolveDisputeDialogProps = {
  open: boolean;
  outcome: DisputeOutcome;
  postingTitle: string;
  amount: number | null;
  posterName: string;
  applicantName: string;
  onCancel: () => void;
  onConfirm: (note: string) => Promise<void>;
};

/**
 * US-47 AC2: confirm where the held payment goes, with a note both students
 * will see (AC3). A release completes the project; a refund cancels it.
 */
export default function ResolveDisputeDialog({
  open,
  outcome,
  postingTitle,
  amount,
  posterName,
  applicantName,
  onCancel,
  onConfirm,
}: ResolveDisputeDialogProps) {
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  const release = outcome === 'RELEASE';
  const held = amount == null ? 'The payment' : `The $${amount.toFixed(2)}`;
  const title = release ? `Release the payment to ${applicantName}?` : `Refund the payment to ${posterName}?`;
  const explanation = release
    ? `${held} held for “${postingTitle}” goes to ${applicantName} and the project is marked complete.`
    : `${held} held for “${postingTitle}” goes back to ${posterName} and the project is cancelled.`;

  const reset = () => {
    setNote('');
    setNoteError('');
    setSubmitError('');
  };

  const handleConfirm = async () => {
    const cleanedNote = note.trim();
    if (!cleanedNote) {
      setNoteError('Please write a note for both students.');
      return;
    }
    if (cleanedNote.length > MAX_NOTE_LENGTH) {
      setNoteError(`Note must be ${MAX_NOTE_LENGTH} characters or fewer.`);
      return;
    }
    setNoteError('');
    setSubmitError('');
    setSaving(true);
    try {
      await onConfirm(cleanedNote);
      reset();
    } catch (requestError: unknown) {
      setSubmitError(apiErrorMessage(requestError, 'Could not save the decision. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    reset();
    onCancel();
  };

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : cancel}
      fullWidth
      maxWidth="sm"
      aria-labelledby="resolve-dispute-title"
    >
      <DialogTitle id="resolve-dispute-title" sx={{ fontWeight: 700 }}>
        {title}
      </DialogTitle>
      <DialogContent dividers>
        <Typography sx={{ color: '#4B5563', mb: 1 }}>{explanation}</Typography>
        <Typography sx={{ color: '#4B5563', mb: 2 }}>
          The dispute closes and both students are notified with your note. This cannot be undone.
        </Typography>
        {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}
        <TextField
          label="Note to both students"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          error={noteError !== ''}
          helperText={noteError || `${note.trim().length}/${MAX_NOTE_LENGTH} characters`}
          multiline
          minRows={3}
          required
          fullWidth
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={cancel} disabled={saving} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={release ? 'primary' : 'warning'}
          onClick={handleConfirm}
          disabled={saving}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
          sx={{ textTransform: 'none', fontWeight: 600 }}
        >
          {release ? 'Release payment' : 'Refund payment'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
