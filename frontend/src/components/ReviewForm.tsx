import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material';
import { apiErrorMessage } from '../lib/api';
import { reviewService } from '../services/reviewService';
import type { ApplicationReviewStatus } from '../types';

type ReviewFormProps = {
  applicationId: number;
  revieweeName: string;
};

export default function ReviewForm({ applicationId, revieweeName }: ReviewFormProps) {
  const [status, setStatus] = useState<ApplicationReviewStatus | null>(null);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [ratingError, setRatingError] = useState('');

  useEffect(() => {
    let active = true;
    reviewService
      .getApplicationStatus(applicationId)
      .then((result) => {
        if (active) setStatus(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setLoadError(apiErrorMessage(requestError, 'Could not load review status. Please try again.'));
        }
      });

    return () => {
      active = false;
    };
  }, [applicationId]);

  const handleSubmit = async () => {
    if (rating === null) {
      setRatingError('Choose a rating from 1 to 5');
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    try {
      await reviewService.createReview(applicationId, {
        rating,
        comment: comment.trim() || null,
      });
      setSubmitted(true);
      setStatus((current) =>
        current ? { ...current, canReview: false, hasReviewed: true } : current,
      );
    } catch (requestError: unknown) {
      setSubmitError(apiErrorMessage(requestError, 'Could not submit your review. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) return <Alert severity="error">{loadError}</Alert>;
  if (!status) {
    return <CircularProgress size={20} aria-label="Loading review status" />;
  }
  if (status.hasReviewed) {
    return (
      <Alert severity="success" role="status">
        {submitted ? 'Review submitted. Thank you.' : `You have already reviewed ${revieweeName}.`}
      </Alert>
    );
  }
  if (!status.canReview) return null;

  return (
    <Box
      role="group"
      aria-label={`Review ${revieweeName}`}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        border: '1px solid #D1E7DD',
        borderRadius: '10px',
        backgroundColor: '#F3F8F5',
        p: 2,
      }}
    >
      <Typography sx={{ fontWeight: 700, color: '#111827' }}>Review {revieweeName}</Typography>
      <FormControl error={!!ratingError}>
        <FormLabel id={`review-rating-label-${applicationId}`}>Rating</FormLabel>
        <RadioGroup
          row
          name={`review-rating-${applicationId}`}
          value={rating ?? ''}
          onChange={(event) => {
            setRating(Number(event.target.value));
            setRatingError('');
          }}
          aria-labelledby={`review-rating-label-${applicationId}`}
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <FormControlLabel
              key={value}
              value={value}
              control={<Radio />}
              label={`${value} Star${value === 1 ? '' : 's'}`}
            />
          ))}
        </RadioGroup>
        {ratingError && <FormHelperText>{ratingError}</FormHelperText>}
      </FormControl>
      <TextField
        label="Comment (optional)"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        multiline
        minRows={2}
        slotProps={{ htmlInput: { maxLength: 2000 } }}
        fullWidth
      />
      {submitError && <Alert severity="error">{submitError}</Alert>}
      <Box>
        <Button
          variant="contained"
          disableElevation
          disabled={submitting}
          onClick={() => void handleSubmit()}
          sx={{ backgroundColor: '#1B4D3E', '&:hover': { backgroundColor: '#163F33' } }}
        >
          {submitting ? <CircularProgress size={20} color="inherit" /> : 'Submit review'}
        </Button>
      </Box>
    </Box>
  );
}
