import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Chip, CircularProgress, Typography } from '@mui/material';
import PostingCard from '../../components/PostingCard';
import { adminService } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';
import type { PostingSummary } from '../../types';

/** US-27 AC1: administrators see every posting, open and filled, with its status. */
export default function AdminPostsPage() {
  const navigate = useNavigate();
  const [postings, setPostings] = useState<PostingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getAllPostings()
      .then(setPostings)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load posts. Please try again.')))
      .finally(() => setLoading(false));
  }, []);

  const statusLabel = (status: PostingSummary['status']) =>
    status === 'OPEN' ? 'Open' : status === 'FILLED' ? 'Filled' : status === 'REMOVED' ? 'Removed' : 'Closed';
  const statusColor = (status: PostingSummary['status']) =>
    status === 'OPEN' ? 'success' : status === 'FILLED' ? 'warning' : status === 'REMOVED' ? 'error' : 'default';

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        Posts
      </Typography>
      <Typography sx={{ color: '#6B7280', mb: 3 }}>
        All posts on the platform. Select a post to see it exactly as students see it.
      </Typography>

      {loading ? (
        <CircularProgress size={28} />
      ) : error ? (
        <Typography sx={{ color: '#B91C1C' }}>{error}</Typography>
      ) : postings.length === 0 ? (
        <Typography sx={{ color: '#6B7280' }}>No posts yet.</Typography>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {postings.map((posting) => (
            <Box key={posting.id}>
              <Chip
                label={statusLabel(posting.status)}
                color={statusColor(posting.status)}
                size="small"
                sx={{ mb: 1, fontWeight: 600 }}
              />
              <PostingCard posting={posting} onClick={() => navigate(`/admin/posts/${posting.id}`)} />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
