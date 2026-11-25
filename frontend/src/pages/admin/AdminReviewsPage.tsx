import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { adminService } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';
import type { Review } from '../../types';

/** US-47 AC2: review moderation queue for administrators. */
export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [selected, setSelected] = useState<Review | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    adminService
      .getReviews()
      .then(setReviews)
      .catch((requestError: unknown) => setError(apiErrorMessage(requestError, 'Could not load reviews. Please try again.')))
      .finally(() => setLoading(false));
  }, []);

  const removeSelected = async () => {
    if (!selected) return;
    setActionError('');
    setRemoving(true);
    try {
      await adminService.removeReview(selected.id);
      setReviews((current) => current.filter((review) => review.id !== selected.id));
      setActionError('');
      setSelected(null);
    } catch (requestError: unknown) {
      setActionError(apiErrorMessage(requestError, 'Could not remove this review. Please try again.'));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        Reviews
      </Typography>
      <Typography sx={{ color: '#6B7280', mb: 3 }}>
        Review removal immediately updates the reviewer’s public profile and average rating.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? (
        <CircularProgress size={28} />
      ) : error ? null : reviews.length === 0 ? (
        <Typography sx={{ color: '#6B7280' }}>No reviews to moderate.</Typography>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {reviews.map((review) => (
            <Card key={review.id} variant="outlined">
              <CardContent sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
                <Box sx={{ flexGrow: 1, minWidth: 240 }}>
                  <Typography sx={{ fontWeight: 700 }}>
                    {review.reviewerName} reviewed {review.revieweeName} · {review.rating}/5
                  </Typography>
                  <Typography color="text.secondary" variant="body2">
                    {review.postingTitle}
                  </Typography>
                  {review.comment && <Typography sx={{ mt: 1 }}>{review.comment}</Typography>}
                </Box>
                <Button
                  color="error"
                  variant="outlined"
                  onClick={() => {
                    setActionError('');
                    setSelected(review);
                  }}
                >
                  Remove review
                </Button>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
      <Dialog
        open={selected !== null}
        onClose={removing ? undefined : () => {
          setActionError('');
          setSelected(null);
        }}
      >
        <DialogTitle>Remove this review?</DialogTitle>
        <DialogContent>
          {actionError && <Alert severity="error" sx={{ mb: 2 }}>{actionError}</Alert>}
          <Typography>
            It will no longer appear publicly or count toward {selected?.revieweeName}’s average rating.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setActionError('');
              setSelected(null);
            }}
            disabled={removing}
          >
            Cancel
          </Button>
          <Button color="error" onClick={() => void removeSelected()} disabled={removing}>
            {removing ? <CircularProgress size={18} /> : 'Remove review'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
