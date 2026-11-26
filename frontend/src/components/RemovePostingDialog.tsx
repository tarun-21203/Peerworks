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

type RemovePostingDialogProps = {
  open: boolean;
  postingTitle: string;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void>;
};

/** US-47 AC1: collect the short reason that is sent to the post's author. */
export default function RemovePostingDialog({
  open,
  postingTitle,
  submitting = false,
  onCancel,
  onConfirm,
}: RemovePostingDialogProps) {
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setReason('');
    setReasonError('');
    setSubmitError('');
  };

  const handleConfirm = async () => {
    const cleanedReason = reason.trim();
    if (!cleanedReason) {
      setReasonError('Please give a reason.');
      return;
    }
    if (cleanedReason.length > MAX_REASON_LENGTH) {
      setReasonError(`Reason must be ${MAX_REASON_LENGTH} characters or fewer.`);
      return;
    }
    setReasonError('');
    setSubmitError('');
    setSaving(true);
    try {
      await onConfirm(cleanedReason);
      reset();
    } catch (requestError: unknown) {
      setSubmitError(apiErrorMessage(requestError, 'Could not remove this post. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const busy = submitting || saving;

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onCancel}
      fullWidth
      maxWidth="sm"
      aria-labelledby="remove-post-title"
    >
      <DialogTitle id="remove-post-title" sx={{ fontWeight: 700 }}>
        Remove post?
      </DialogTitle>
      <DialogContent dividers>
        <Typography sx={{ color: '#4B5563', mb: 2 }}>
          “{postingTitle}” will no longer be visible to students. The poster will receive your reason.
        </Typography>
        {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}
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
        <Button onClick={onCancel} disabled={busy} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={handleConfirm}
          disabled={busy}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
          sx={{ textTransform: 'none', fontWeight: 600 }}
        >
          Remove post
        </Button>
      </DialogActions>
    </Dialog>
  );
}
