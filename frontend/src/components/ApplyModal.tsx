import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  Typography,
} from '@mui/material';
import type { Application, PostingDetail } from '../types';
import { applicationService } from '../services/applicationService';
import { apiErrorMessage } from '../lib/api';

interface ApplyModalProps {
  open: boolean;
  posting: PostingDetail;
  onClose: () => void;
  onSuccess: (application: Application) => void;
}

export default function ApplyModal({ open, posting, onClose, onSuccess }: ApplyModalProps) {
  const [note, setNote] = useState(
    'I have built two React projects with hooks and React Router, and I can meet on Tuesdays and Thursdays. Happy to share my GitHub.',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!note.trim()) {
      setError('Please write a note before submitting.');
      return;
    }
    if (note.length > 500) {
      setError('Note must be 500 characters or less.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const application = await applicationService.applyToPosting(posting.id, { shortNote: note.trim() });
      onSuccess(application);
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Failed to submit application. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: '16px',
            p: { xs: 2.5, sm: 3.5 },
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.15)',
          },
        },
      }}
    >
      <DialogContent sx={{ p: 0 }}>
        {/* Modal Title */}
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: { xs: '1.2rem', sm: '1.35rem' },
            color: '#111827',
            letterSpacing: '-0.02em',
          }}
        >
          Apply to {posting.title}
        </Typography>

        {/* Modal Subtitle */}
        <Typography
          sx={{
            fontSize: '0.9rem',
            color: '#6B7280',
            mt: 0.75,
            lineHeight: 1.45,
          }}
        >
          Write a short note for {posting.posterName}. Mention relevant experience and when you
          can start.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: '8px' }}>
            {error}
          </Alert>
        )}

        {/* Note input container matching Image 3 */}
        <Box
          sx={{
            mt: 2.5,
            border: '1px solid #D1D5DB',
            borderRadius: '10px',
            p: 1.75,
            backgroundColor: '#FFFFFF',
            '&:focus-within': {
              borderColor: '#1B4D3E',
              boxShadow: '0 0 0 1px #1B4D3E',
            },
          }}
        >
          <Typography
            component="label"
            htmlFor="apply-note-input"
            sx={{
              display: 'block',
              fontSize: '0.785rem',
              color: '#6B7280',
              fontWeight: 500,
              mb: 0.5,
            }}
          >
            Your note
          </Typography>
          <Box
            component="textarea"
            id="apply-note-input"
            value={note}
            onChange={(e) => {
              if (e.target.value.length <= 500) {
                setNote(e.target.value);
              }
            }}
            rows={4}
            placeholder="Introduce yourself and your experience..."
            sx={{
              width: '100%',
              border: 'none',
              outline: 'none',
              resize: 'none',
              fontFamily: 'inherit',
              fontSize: '0.925rem',
              lineHeight: 1.5,
              color: '#1F2937',
              p: 0,
              backgroundColor: 'transparent',
            }}
          />
        </Box>

        {/* Character count */}
        <Typography
          sx={{
            fontSize: '0.78rem',
            color: '#6B7280',
            mt: 0.75,
          }}
        >
          {note.length}/500
        </Typography>

        {/* Action buttons */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 1.5,
            mt: 3,
          }}
        >
          <Button
            onClick={onClose}
            disabled={submitting}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              color: '#374151',
              px: 2.5,
              py: 0.9,
              borderRadius: '8px',
              '&:hover': {
                backgroundColor: '#F3F4F6',
              },
            }}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={submitting}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.925rem',
              backgroundColor: '#1B4D3E',
              color: '#FFFFFF',
              px: 3,
              py: 1,
              borderRadius: '8px',
              boxShadow: 'none',
              '&:hover': {
                backgroundColor: '#13382D',
                boxShadow: 'none',
              },
            }}
          >
            {submitting ? <CircularProgress size={20} color="inherit" /> : 'Submit application'}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
