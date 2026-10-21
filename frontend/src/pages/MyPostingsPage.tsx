import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import Layout from '../components/Layout';
import { postingService } from '../services/postingService';
import type { MyPosting } from '../types';
import { formatRelativeTime } from '../utils/formatters';

/**
 * US-09 View My Postings, per the Figma "08 My postings" frame: each of the poster's postings with
 * its status, applicant count and how many applications are still to review. "View applicants"
 * opens the applicants route for that posting; the applicants page itself comes with US-16.
 */
const STATUS_STYLES: Record<MyPosting['status'], { label: string; bg: string; color: string }> = {
  OPEN: { label: 'Open', bg: '#D1FAE5', color: '#065F46' },
  FILLED: { label: 'Filled', bg: '#E0E7FF', color: '#3730A3' },
  CLOSED: { label: 'Closed', bg: '#F3F4F6', color: '#4B5563' },
};

const cardSx = { border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' };

export default function MyPostingsPage() {
  const [postings, setPostings] = useState<MyPosting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    postingService
      .getMyPostings()
      .then((data) => {
        if (active) setPostings(data);
      })
      .catch(() => {
        if (active) setError('Could not load your postings. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Layout>
      <Box sx={{ maxWidth: 960 }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 2,
            flexWrap: 'wrap',
            mb: 3.5,
          }}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
              My postings
            </Typography>
            <Typography sx={{ color: '#374151' }}>
              Review applicants and close postings once the work is filled.
            </Typography>
          </Box>
          <Button
            component={RouterLink}
            to="/create-posting"
            variant="contained"
            disableElevation
            sx={primaryButtonSx}
          >
            New posting
          </Button>
        </Box>

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}

        {!loading && error && <Alert severity="error">{error}</Alert>}

        {!loading && !error && postings.length === 0 && (
          <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ fontWeight: 700, color: '#111827', mb: 1 }}>
                You haven't created any postings yet
              </Typography>
              <Typography sx={{ color: '#6B7280', mb: 2.5 }}>
                Post a task and students with the right skills can apply.
              </Typography>
              <Button
                component={RouterLink}
                to="/create-posting"
                variant="contained"
                disableElevation
                sx={primaryButtonSx}
              >
                Create posting
              </Button>
            </CardContent>
          </Card>
        )}

        {!loading && !error && postings.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {postings.map((posting) => (
              <MyPostingCard key={posting.id} posting={posting} />
            ))}
          </Box>
        )}
      </Box>
    </Layout>
  );
}

function MyPostingCard({ posting }: { posting: MyPosting }) {
  const status = STATUS_STYLES[posting.status];
  return (
    <Card elevation={0} sx={cardSx}>
      <CardContent sx={{ p: { xs: 2.5, md: 3 }, '&:last-child': { pb: { xs: 2.5, md: 3 } } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
          <Box>
            <Typography sx={{ fontWeight: 700, color: '#111827' }}>{posting.title}</Typography>
            <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', mt: 0.25 }}>
              {posting.domain}, posted {formatRelativeTime(posting.createdAt).toLowerCase()}
            </Typography>
          </Box>
          <Box
            sx={{
              alignSelf: 'flex-start',
              px: 1.5,
              py: 0.35,
              borderRadius: '9999px',
              backgroundColor: status.bg,
              color: status.color,
              fontSize: '0.8rem',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {status.label}
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.75, color: '#374151' }}>
          <PeopleAltOutlinedIcon sx={{ fontSize: 18 }} />
          <Typography sx={{ fontSize: '0.875rem' }}>
            {posting.applicantCount} {posting.applicantCount === 1 ? 'applicant' : 'applicants'}
          </Typography>
          {posting.toReviewCount > 0 && (
            <Box
              sx={{
                px: 1.25,
                py: 0.25,
                borderRadius: '9999px',
                backgroundColor: '#FCD34D',
                color: '#78350F',
                fontSize: '0.75rem',
                fontWeight: 700,
              }}
            >
              {posting.toReviewCount} to review
            </Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
          <Button
            component={RouterLink}
            to={`/my-postings/${posting.id}/applicants`}
            variant="contained"
            disableElevation
            size="small"
            sx={primaryButtonSx}
          >
            View applicants
          </Button>
          <Button component={RouterLink} to={`/postings/${posting.id}`} size="small" sx={textButtonSx}>
            Open posting
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

const primaryButtonSx = {
  borderRadius: '8px',
  textTransform: 'none',
  fontWeight: 600,
  backgroundColor: '#1B4D3E',
  '&:hover': { backgroundColor: '#163F33' },
};

const textButtonSx = { textTransform: 'none', fontWeight: 600, color: '#1B4D3E' };
