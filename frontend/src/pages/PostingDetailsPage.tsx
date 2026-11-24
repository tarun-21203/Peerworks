import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Divider,
  Snackbar,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBackRounded';
import CheckCircleIcon from '@mui/icons-material/CheckCircleRounded';
import Layout from '../components/Layout';
import ApplyModal from '../components/ApplyModal';
import { apiErrorMessage } from '../lib/api';
import { postingService } from '../services/postingService';
import { reviewService } from '../services/reviewService';
import type { Application, PostingDetail, ReviewSummary } from '../types';
import {
  formatCommitmentType,
  formatCompensation,
  formatRelativeTime,
  getDomainColor,
} from '../utils/formatters';

export default function PostingDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [posting, setPosting] = useState<PostingDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [applyModalOpen, setApplyModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    postingService
      .getPostingById(id)
      .then((data) => {
        setPosting(data);
        setError(null);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Posting not found.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  const handleApplySuccess = (application: Application) => {
    setApplyModalOpen(false);
    if (posting) {
      setPosting({ ...posting, hasApplied: true, myApplicationId: application.id });
      setToastMessage(`Application submitted successfully to ${posting.posterName}!`);
    }
  };

  if (loading) {
    return (
      <Layout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
          <CircularProgress sx={{ color: '#1B4D3E' }} />
        </Box>
      </Layout>
    );
  }

  if (error || !posting) {
    return (
      <Layout>
        <Box sx={{ mb: 3 }}>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate('/postings')}
            sx={{
              color: '#1B4D3E',
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.95rem',
            }}
          >
            Back to all postings
          </Button>
        </Box>
        <Alert severity="error" sx={{ borderRadius: '12px' }}>
          {error || 'Posting not found.'}
        </Alert>
      </Layout>
    );
  }

  const domainColor = getDomainColor(posting.domain);
  const commitment = formatCommitmentType(posting.commitmentType);
  const timeAgo = formatRelativeTime(posting.createdAt);
  const posterInitial = posting.posterName ? posting.posterName.charAt(0).toUpperCase() : 'U';

  return (
    <Layout>
      {/* Top back navigation matching Image 2 */}
      <Box sx={{ mb: 3.5 }}>
        <Box
          component="button"
          onClick={() => navigate('/postings')}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 1,
            backgroundColor: 'transparent',
            border: 'none',
            color: '#1B4D3E',
            fontSize: '0.95rem',
            fontWeight: 600,
            cursor: 'pointer',
            p: 0,
            '&:hover': {
              textDecoration: 'underline',
            },
          }}
        >
          <ArrowBackIcon sx={{ fontSize: 18 }} />
          Back to all postings
        </Box>
      </Box>

      {/* Two column grid matching Image 2 */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1fr 340px' },
          gap: 3.5,
          alignItems: 'start',
        }}
      >
        {/* Left column: Main posting card */}
        <Box
          sx={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E5E7EB',
            p: { xs: 3, sm: 4.5 },
          }}
        >
          {/* Top pills row */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, mb: 2.5 }}>
            {/* Domain pill */}
            <Box
              sx={{
                px: 1.75,
                py: 0.45,
                borderRadius: '9999px',
                backgroundColor: domainColor.badgeBg,
                color: domainColor.badgeText,
                fontSize: '0.825rem',
                fontWeight: 600,
              }}
            >
              {posting.domain}
            </Box>

            {/* Commitment pill */}
            <Box
              sx={{
                px: 1.75,
                py: 0.45,
                borderRadius: '9999px',
                backgroundColor: '#F3F4F6',
                color: '#374151',
                fontSize: '0.825rem',
                fontWeight: 600,
              }}
            >
              {commitment}
            </Box>

            {/* Status pill */}
            <Box
              sx={{
                px: 1.75,
                py: 0.45,
                borderRadius: '9999px',
                backgroundColor: posting.status === 'CLOSED' ? '#F3F4F6' : '#D1FAE5',
                color: posting.status === 'CLOSED' ? '#4B5563' : '#065F46',
                fontSize: '0.825rem',
                fontWeight: 600,
              }}
            >
              {posting.status === 'OPEN' ? 'Open' : posting.status === 'CLOSED' ? 'Closed' : 'Filled'}
            </Box>
          </Box>

          {/* Posting Title */}
          <Typography
            variant="h4"
            sx={{
              fontWeight: 800,
              fontSize: { xs: '1.65rem', sm: '2rem' },
              color: '#111827',
              letterSpacing: '-0.02em',
              mb: 3,
            }}
          >
            {posting.title}
          </Typography>

          {/* Poster info row */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3.5 }}>
            <Avatar
              sx={{
                width: 48,
                height: 48,
                backgroundColor: '#1E3A34',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '1.15rem',
              }}
            >
              {posterInitial}
            </Avatar>
            <Box>
              <Typography
                sx={{
                  fontWeight: 700,
                  fontSize: '0.975rem',
                  color: '#111827',
                  lineHeight: 1.2,
                }}
              >
                {posting.posterName}
              </Typography>
              <Typography
                sx={{
                  fontSize: '0.85rem',
                  color: '#6B7280',
                  mt: 0.25,
                }}
              >
                {posting.posterDepartment}, posted {timeAgo}
              </Typography>
              <PosterRating posterId={posting.posterId} />
            </Box>
          </Box>

          {/* Divider line */}
          <Divider sx={{ borderColor: '#E5E7EB', my: 3.5 }} />

          {/* About this posting section */}
          <Box>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                fontSize: '1.1rem',
                color: '#111827',
                mb: 1.5,
              }}
            >
              About this posting
            </Typography>
            <Typography
              sx={{
                color: '#374151',
                fontSize: '0.965rem',
                lineHeight: 1.7,
                whiteSpace: 'pre-line',
              }}
            >
              {posting.description}
            </Typography>
          </Box>
        </Box>

        {/* Right column: Sidebar card */}
        <Box
          sx={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E5E7EB',
            p: 3.5,
          }}
        >
          {/* Time commitment item */}
          <Box sx={{ mb: 3 }}>
            <Typography
              sx={{
                fontSize: '0.8rem',
                color: '#6B7280',
                fontWeight: 500,
                mb: 0.5,
              }}
            >
              Time commitment
            </Typography>
            <Typography
              sx={{
                fontSize: '1.05rem',
                fontWeight: 700,
                color: '#111827',
              }}
            >
              {posting.timeCommitment}
            </Typography>
          </Box>

          {/* Compensation item */}
          <Box sx={{ mb: 3 }}>
            <Typography
              sx={{
                fontSize: '0.8rem',
                color: '#6B7280',
                fontWeight: 500,
                mb: 0.5,
              }}
            >
              Compensation
            </Typography>
            <Typography
              sx={{
                fontSize: '1.05rem',
                fontWeight: 700,
                color: '#111827',
              }}
            >
              {formatCompensation(posting.compensation, posting.commitmentType, true)}
            </Typography>
          </Box>

          {/* Skill needed item */}
          <Box sx={{ mb: 4 }}>
            <Typography
              sx={{
                fontSize: '0.8rem',
                color: '#6B7280',
                fontWeight: 500,
                mb: 0.5,
              }}
            >
              Skill needed
            </Typography>
            <Typography
              sx={{
                fontSize: '1.05rem',
                fontWeight: 700,
                color: '#111827',
              }}
            >
              {posting.skillNeeded || 'General'}
            </Typography>
          </Box>

          {/* Apply button matching Image 2 */}
          {posting.isOwner ? (
            <Button
              fullWidth
              disabled
              variant="contained"
              sx={{
                py: 1.3,
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.95rem',
                backgroundColor: '#F3F4F6',
                color: '#6B7280',
              }}
            >
              Your posting
            </Button>
          ) : posting.hasApplied ? (
            <>
            <Button
              fullWidth
              disabled
              variant="contained"
              startIcon={<CheckCircleIcon sx={{ color: '#10B981' }} />}
              sx={{
                py: 1.3,
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.95rem',
                backgroundColor: '#ECFDF5',
                color: '#065F46',
              }}
            >
              Applied
            </Button>
            {/* US-29: the applicant messages the poster about their application */}
            {posting.myApplicationId !== null && (
              <Button
                fullWidth
                variant="outlined"
                onClick={() => navigate(`/applications/${posting.myApplicationId}/messages`)}
                sx={{
                  mt: 1.5,
                  py: 1.3,
                  borderRadius: '8px',
                  textTransform: 'none',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  color: '#1B4D3E',
                  borderColor: '#1B4D3E',
                }}
              >
                Message {posting.posterName}
              </Button>
            )}
            </>
          ) : posting.status !== 'OPEN' ? (
            /* US-10 AC3: closed or filled postings take no applications */
            <Button
              fullWidth
              disabled
              variant="contained"
              sx={{
                py: 1.3,
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.95rem',
                backgroundColor: '#F3F4F6',
                color: '#6B7280',
              }}
            >
              No longer accepting applications
            </Button>
          ) : (
            <Button
              fullWidth
              variant="contained"
              onClick={() => setApplyModalOpen(true)}
              sx={{
                py: 1.3,
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.95rem',
                backgroundColor: '#1B4D3E',
                color: '#FFFFFF',
                boxShadow: 'none',
                '&:hover': {
                  backgroundColor: '#13382D',
                  boxShadow: 'none',
                },
              }}
            >
              Apply to this posting
            </Button>
          )}
        </Box>
      </Box>

      {/* Apply Modal Dialog */}
      {posting && (
        <ApplyModal
          open={applyModalOpen}
          posting={posting}
          onClose={() => setApplyModalOpen(false)}
          onSuccess={handleApplySuccess}
        />
      )}

      {/* Notification toast */}
      <Snackbar
        open={Boolean(toastMessage)}
        autoHideDuration={5000}
        onClose={() => setToastMessage(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setToastMessage(null)}
          severity="success"
          sx={{ width: '100%', borderRadius: '10px' }}
        >
          {toastMessage}
        </Alert>
      </Snackbar>
    </Layout>
  );
}

function PosterRating({ posterId }: { posterId: number }) {
  const [result, setResult] = useState<{ posterId: number; summary: ReviewSummary } | null>(null);
  const [error, setError] = useState<{ posterId: number; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    reviewService
      .getUserReviews(posterId)
      .then((summary) => {
        if (active) setResult({ posterId, summary });
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError({
            posterId,
            message: apiErrorMessage(requestError, 'Could not load poster rating. Please try again.'),
          });
        }
      })

    return () => {
      active = false;
    };
  }, [posterId]);

  const currentSummary = result?.posterId === posterId ? result.summary : null;
  const currentError = error?.posterId === posterId ? error.message : '';
  const loading = !currentSummary && !currentError;

  if (loading) {
    return (
      <Typography role="status" sx={{ fontSize: '0.85rem', color: '#6B7280', mt: 0.25 }}>
        Loading poster rating...
      </Typography>
    );
  }
  if (currentError) {
    return <Alert severity="error">{currentError}</Alert>;
  }
  if (!currentSummary || currentSummary.reviewCount === 0) {
    return (
      <Typography sx={{ fontSize: '0.85rem', color: '#6B7280', mt: 0.25 }}>
        no reviews yet
      </Typography>
    );
  }

  return (
    <Typography sx={{ fontSize: '0.85rem', color: '#374151', mt: 0.25 }}>
      Average rating: {currentSummary.averageRating.toFixed(1)} / 5 ({currentSummary.reviewCount}{' '}
      {currentSummary.reviewCount === 1 ? 'review' : 'reviews'})
    </Typography>
  );
}
