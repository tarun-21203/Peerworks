import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Avatar, Box, Button, CircularProgress, Divider, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBackRounded';
import { postingService } from '../../services/postingService';
import { adminService } from '../../services/adminService';
import RemovePostingDialog from '../../components/RemovePostingDialog';
import { apiErrorMessage } from '../../lib/api';
import { formatCommitmentType, formatRelativeTime } from '../../utils/formatters';
import type { PostingDetail } from '../../types';

/**
 * US-27 AC2/AC3: an administrator opening a post from the admin area sees
 * the same details students see, read-only — no apply, edit or delete
 * controls — and stays inside the admin area: back goes to /admin/posts.
 */
export default function AdminPostingDetailsPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const [posting, setPosting] = useState<PostingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);

  useEffect(() => {
    if (!postId) return;
    postingService
      .getPostingById(postId)
      .then(setPosting)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load post. Please try again.')))
      .finally(() => setLoading(false));
  }, [postId]);

  if (loading) return <CircularProgress size={28} />;
  if (error) return <Typography sx={{ color: '#B91C1C' }}>{error}</Typography>;
  if (!posting) return <Typography sx={{ color: '#6B7280' }}>Post not found.</Typography>;

  const commitment = formatCommitmentType(posting.commitmentType);
  const timeAgo = formatRelativeTime(posting.createdAt);
  const posterInitial = posting.posterName ? posting.posterName.charAt(0).toUpperCase() : '?';
  const removePosting = async (reason: string) => {
    await adminService.removePosting(posting.id, reason);
    navigate('/admin/posts');
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/admin/posts')}
          sx={{ color: '#1B4D3E', textTransform: 'none', fontWeight: 600 }}
        >
          Back to posts
        </Button>
        {posting.status !== 'REMOVED' && (
          <Button
            variant="outlined"
            color="error"
            onClick={() => setRemoveDialogOpen(true)}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            Remove post
          </Button>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 4, alignItems: 'flex-start' }}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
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
              {posting.domain}
            </Box>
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
            <Box
              sx={{
                px: 1.75,
                py: 0.45,
                borderRadius: '9999px',
                backgroundColor: posting.status === 'REMOVED'
                  ? '#FEE2E2'
                  : posting.status === 'CLOSED'
                    ? '#F3F4F6'
                    : '#D1FAE5',
                color: posting.status === 'REMOVED'
                  ? '#991B1B'
                  : posting.status === 'CLOSED'
                    ? '#4B5563'
                    : '#065F46',
                fontSize: '0.825rem',
                fontWeight: 600,
              }}
            >
              {posting.status === 'OPEN'
                ? 'Open'
                : posting.status === 'CLOSED'
                  ? 'Closed'
                  : posting.status === 'REMOVED'
                    ? 'Removed'
                    : 'Filled'}
            </Box>
          </Box>

          <Typography
            variant="h4"
            sx={{ fontWeight: 800, fontSize: { xs: '1.65rem', sm: '2rem' }, color: '#111827', mb: 3 }}
          >
            {posting.title}
          </Typography>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3.5 }}>
            <Avatar
              sx={{ width: 48, height: 48, backgroundColor: '#1E3A34', color: '#FFFFFF', fontWeight: 700, fontSize: '1.15rem' }}
            >
              {posterInitial}
            </Avatar>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '0.975rem', color: '#111827', lineHeight: 1.2 }}>
                {posting.posterName}
              </Typography>
              <Typography sx={{ fontSize: '0.85rem', color: '#6B7280', mt: 0.25 }}>
                {posting.posterDepartment}, posted {timeAgo}
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ borderColor: '#E5E7EB', my: 3.5 }} />

          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.1rem', color: '#111827', mb: 1.5 }}>
            About this posting
          </Typography>
          <Typography sx={{ color: '#374151', fontSize: '0.965rem', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
            {posting.description}
          </Typography>
        </Box>

        <Box
          sx={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E5E7EB',
            p: 3.5,
            width: { xs: '100%', md: 300 },
            flexShrink: 0,
            boxSizing: 'border-box',
          }}
        >
          <Box sx={{ mb: 3 }}>
            <Typography sx={{ fontSize: '0.8rem', color: '#6B7280', fontWeight: 500, mb: 0.5 }}>
              Time commitment
            </Typography>
            <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: '#111827' }}>
              {posting.timeCommitment}
            </Typography>
          </Box>
          <Box sx={{ mb: 3 }}>
            <Typography sx={{ fontSize: '0.8rem', color: '#6B7280', fontWeight: 500, mb: 0.5 }}>
              Compensation
            </Typography>
            <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: '#111827' }}>
              ${Number(posting.compensation).toFixed(0)} per hour
            </Typography>
          </Box>
          <Box>
            <Typography sx={{ fontSize: '0.8rem', color: '#6B7280', fontWeight: 500, mb: 0.5 }}>
              Skill needed
            </Typography>
            <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: '#111827' }}>
              {posting.skillNeeded || 'General'}
            </Typography>
          </Box>
        </Box>
      </Box>
      <RemovePostingDialog
        open={removeDialogOpen}
        postingTitle={posting.title}
        onCancel={() => setRemoveDialogOpen(false)}
        onConfirm={removePosting}
      />
    </Box>
  );
}
