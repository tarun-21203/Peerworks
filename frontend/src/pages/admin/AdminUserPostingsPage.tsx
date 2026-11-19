import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBackRounded';
import PostingCard from '../../components/PostingCard';
import SuspendUserDialog from '../../components/SuspendUserDialog';
import { adminService, type AdminUser } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';
import type { PostingSummary } from '../../types';

/**
 * US-26 AC2: opening a user shows that user's postings, in every status.
 * US-46: from here an administrator suspends a student with a reason, or
 * reinstates them. Administrators cannot be suspended, so no action is shown.
 */
export default function AdminUserPostingsPage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [postings, setPostings] = useState<PostingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [reinstating, setReinstating] = useState(false);
  const [actionError, setActionError] = useState('');

  const handleSuspend = async (reason: string) => {
    if (!user) return;
    setActionError('');
    setUser(await adminService.suspendUser(user.id, reason));
    setSuspendOpen(false);
  };

  const handleReinstate = async () => {
    if (!user) return;
    setActionError('');
    setReinstating(true);
    try {
      setUser(await adminService.reinstateUser(user.id));
    } catch (requestError: unknown) {
      setActionError(apiErrorMessage(requestError, 'Could not reinstate this user. Please try again.'));
    } finally {
      setReinstating(false);
    }
  };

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

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 1 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827' }}>
          {user ? user.name : 'User postings'}
        </Typography>
        {user?.suspended && (
          <Box
            sx={{
              px: 1.5,
              py: 0.35,
              borderRadius: '9999px',
              backgroundColor: '#FEE2E2',
              color: '#991B1B',
              fontSize: '0.785rem',
              fontWeight: 600,
            }}
          >
            Suspended
          </Box>
        )}
      </Box>
      {user && (
        <Typography sx={{ color: '#6B7280', mb: user.suspended || user.role === 'STUDENT' ? 1.5 : 3 }}>
          {user.email} · {postings.length} posting{postings.length === 1 ? '' : 's'}
        </Typography>
      )}
      {user?.suspended && user.suspensionReason && (
        <Typography sx={{ color: '#374151', mb: 1.5, overflowWrap: 'anywhere' }}>
          Reason: {user.suspensionReason}
        </Typography>
      )}
      {actionError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {actionError}
        </Alert>
      )}
      {user?.role === 'STUDENT' && (
        <Box sx={{ mb: 3 }}>
          {user.suspended ? (
            <Button
              variant="contained"
              onClick={handleReinstate}
              disabled={reinstating}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Reinstate user
            </Button>
          ) : (
            <Button
              variant="outlined"
              color="error"
              onClick={() => setSuspendOpen(true)}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Suspend user
            </Button>
          )}
        </Box>
      )}
      {user && (
        <SuspendUserDialog
          open={suspendOpen}
          userName={user.name}
          onCancel={() => setSuspendOpen(false)}
          onConfirm={handleSuspend}
        />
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
