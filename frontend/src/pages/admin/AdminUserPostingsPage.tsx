import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBackRounded';
import PostingCard from '../../components/PostingCard';
import { adminService, type AdminUser } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';
import type { PostingSummary } from '../../types';

/** US-26 AC2: opening a user shows that user's postings, in every status. */
export default function AdminUserPostingsPage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [postings, setPostings] = useState<PostingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    adminService
      .getUsers()
      .then((all) => setUser(all.find((u) => u.id === Number(userId)) ?? null))
      .catch(() => undefined);
    adminService
      .getUserPostings(userId)
      .then(setPostings)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load postings. Please try again.')))
      .finally(() => setLoading(false));
  }, [userId]);

  return (
    <Box>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate('/admin/users')}
        sx={{ mb: 2, color: '#1B4D3E', textTransform: 'none', fontWeight: 600 }}
      >
        Back to users
      </Button>

      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        {user ? user.name : 'User postings'}
      </Typography>
      {user && (
        <Typography sx={{ color: '#6B7280', mb: 3 }}>
          {user.email} · {postings.length} posting{postings.length === 1 ? '' : 's'}
        </Typography>
      )}

      {loading ? (
        <CircularProgress size={28} />
      ) : error ? (
        <Typography sx={{ color: '#B91C1C' }}>{error}</Typography>
      ) : postings.length === 0 ? (
        <Typography sx={{ color: '#6B7280' }}>This user has not posted anything yet.</Typography>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {postings.map((posting) => (
            <PostingCard
              key={posting.id}
              posting={posting}
              onClick={() => navigate(`/admin/posts/${posting.id}`)}
            />
          ))}
        </Box>
      )}
    </Box>
  );
}
