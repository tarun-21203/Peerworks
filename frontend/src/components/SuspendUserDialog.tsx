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

const MAX_REASON_LENGTH = 500;

type SuspendUserDialogProps = {
  open: boolean;
  userName: string;
  onCancel: () => void;
  /** Suspends with the trimmed reason; the parent closes the dialog when it resolves. */
  onConfirm: (reason: string) => Promise<void>;
};

/** US-46 AC1: the administrator gives a short reason before suspending a user. */
export default function SuspendUserDialog({ open, userName, onCancel, onConfirm }: SuspendUserDialogProps) {
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Start empty next time: cleared once the closing animation has finished.
  const resetForm = () => {
    setReason('');
    setReasonError('');
    setSubmitError('');
  };

  const handleSuspend = async () => {
    const trimmed = reason.trim();
    if (trimmed === '') {
      setReasonError('Please give a reason.');
      return;
    }
    if (trimmed.length > MAX_REASON_LENGTH) {
      setReasonError(`Reason must be ${MAX_REASON_LENGTH} characters or fewer.`);
      return;
    }
    setReasonError('');
    setSubmitError('');
    setSubmitting(true);
    try {
      await onConfirm(trimmed);
    } catch (requestError: unknown) {
      setSubmitError(apiErrorMessage(requestError, 'Could not suspend this user. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      fullWidth
      maxWidth="sm"
      aria-labelledby="suspend-user-title"
      slotProps={{ transition: { onExited: resetForm } }}
    >
      <DialogTitle id="suspend-user-title" sx={{ fontWeight: 700 }}>
        Suspend {userName}?
      </DialogTitle>
      <DialogContent dividers>
        <Typography sx={{ color: '#4B5563', mb: 2 }}>
          They will not be able to log in, and their open postings leave the feed until you
          reinstate them.
        </Typography>
        {submitError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {submitError}
          </Alert>
        )}
        <TextField
          label="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={reasonError !== ''}
          helperText={reasonError || `${reason.trim().length}/${MAX_REASON_LENGTH} characters`}
          multiline
          minRows={3}
          required
          fullWidth
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onCancel} disabled={submitting} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={handleSuspend}
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
          sx={{ textTransform: 'none', fontWeight: 600 }}
        >
          Suspend
        </Button>
      </DialogActions>
    </Dialog>
  );
}
