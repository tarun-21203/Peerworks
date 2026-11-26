import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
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
  DialogContentText,
  DialogTitle,
  Typography,
} from '@mui/material';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import Layout from '../components/Layout';
import { postingService } from '../services/postingService';
import { projectService } from '../services/projectService';
import type { MyPosting, ProjectSummary } from '../types';
import { formatRelativeTime } from '../utils/formatters';

/**
 * US-09 View My Postings, per the Figma "08 My postings" frame: each of the poster's postings with
 * its status, applicant count and how many applications are still to review. "View applicants"
 * opens the applicants route for that posting; the applicants page itself comes with US-16.
 * Open postings can be edited or closed (US-10); closing asks for confirmation first. A posting
 * with a confirmed booking links to its project (US-37).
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
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [toClose, setToClose] = useState<MyPosting | null>(null);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState('');

  async function confirmClose() {
    if (!toClose) return;
    setClosing(true);
    setCloseError('');
    try {
      await postingService.closePosting(toClose.id);
      setPostings((prev) => prev.map((p) => (p.id === toClose.id ? { ...p, status: 'CLOSED' } : p)));
      setToClose(null);
    } catch {
      setCloseError('Could not close the posting. Please try again.');
    } finally {
      setClosing(false);
    }
  }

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
    // US-37 AC3: the projects on these postings; without them the postings still show.
    projectService
      .getMyProjects()
      .then((data) => {
        if (active) setProjects(data.filter((project) => project.viewerRole === 'POSTER'));
      })
      .catch(() => {});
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
              <MyPostingCard
                key={posting.id}
                posting={posting}
                projects={projects.filter((project) => project.postingId === posting.id)}
                onClose={() => setToClose(posting)}
              />
            ))}
          </Box>
        )}
      </Box>

      <Dialog open={toClose !== null} onClose={() => !closing && setToClose(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Close this posting?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            "{toClose?.title}" will no longer appear in the postings feed, and students won't be able
            to apply to it.
          </DialogContentText>
          {closeError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {closeError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setToClose(null)} disabled={closing} sx={textButtonSx}>
            Keep it open
          </Button>
          <Button
            onClick={confirmClose}
            disabled={closing}
            variant="contained"
            disableElevation
            sx={primaryButtonSx}
          >
            {closing ? 'Closing…' : 'Close posting'}
          </Button>
        </DialogActions>
      </Dialog>
    </Layout>
  );
}

function MyPostingCard({
  posting,
  projects,
  onClose,
}: {
  posting: MyPosting;
  projects: ProjectSummary[];
  onClose: () => void;
}) {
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
          {projects.map((project) => (
            <Button
              key={project.applicationId}
              component={RouterLink}
              to={`/applications/${project.applicationId}/project`}
              size="small"
              aria-label={`Open project with ${project.otherPersonName}`}
              sx={textButtonSx}
            >
              Open project
            </Button>
          ))}
          <Button component={RouterLink} to={`/postings/${posting.id}`} size="small" sx={textButtonSx}>
            Open posting
          </Button>
          {posting.status === 'OPEN' && (
            <>
              <Button
                component={RouterLink}
                to={`/my-postings/${posting.id}/edit`}
                size="small"
                sx={textButtonSx}
              >
                Edit
              </Button>
              <Button size="small" onClick={onClose} sx={textButtonSx}>
                Close posting
              </Button>
            </>
          )}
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
