import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import Layout from '../components/Layout';
import { projectService } from '../services/projectService';
import type { ProjectSummary } from '../types';
import { formatCalendarDate } from '../utils/formatters';

/**
 * US-37 Track My Projects: every project with a confirmed booking, as poster or applicant, with
 * the posting title, the other person, the next due date and the status. Opening one goes to the
 * project page, which shows the agreed scope, the due date and every milestone.
 */
const STATUS_STYLES: Record<ProjectSummary['status'], { label: string; bg: string; color: string }> = {
  IN_PROGRESS: { label: 'In progress', bg: '#D1FAE5', color: '#065F46' },
  IN_DISPUTE: { label: 'In dispute', bg: '#FEF3C7', color: '#92400E' },
  COMPLETED: { label: 'Completed', bg: '#E0E7FF', color: '#3730A3' },
  CANCELLED: { label: 'Cancelled', bg: '#F3F4F6', color: '#4B5563' },
};

const cardSx = { border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' };

export default function MyProjectsPage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    projectService
      .getMyProjects()
      .then((data) => {
        if (active) setProjects(data);
      })
      .catch(() => {
        if (active) setError('Could not load your projects. Please try again.');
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
        <Box sx={{ mb: 3.5 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
            My projects
          </Typography>
          <Typography sx={{ color: '#374151' }}>See what is due next and what is finished.</Typography>
        </Box>

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}

        {!loading && error && <Alert severity="error">{error}</Alert>}

        {!loading && !error && projects.length === 0 && (
          <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ color: '#374151' }}>
                No projects yet. A project shows up here once its booking is confirmed.
              </Typography>
            </CardContent>
          </Card>
        )}

        {!loading && !error && projects.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {projects.map((project) => (
              <ProjectCard key={project.applicationId} project={project} />
            ))}
          </Box>
        )}
      </Box>
    </Layout>
  );
}

function ProjectCard({ project }: { project: ProjectSummary }) {
  const status = STATUS_STYLES[project.status];
  return (
    <Card elevation={0} sx={cardSx} data-testid="project-card">
      <CardContent sx={{ p: { xs: 2.5, md: 3 }, '&:last-child': { pb: { xs: 2.5, md: 3 } } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700, color: '#111827', overflowWrap: 'anywhere' }}>
              {project.postingTitle}
            </Typography>
            <Typography sx={{ color: '#374151', fontSize: '0.9rem', mt: 0.25 }}>
              With {project.otherPersonName}
            </Typography>
            <Typography sx={{ color: '#6B7280', fontSize: '0.8rem', mt: 0.25 }}>
              {project.viewerRole === 'POSTER' ? 'You posted this' : 'You applied'}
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
          <EventOutlinedIcon sx={{ fontSize: 18 }} />
          <Typography sx={{ fontSize: '0.875rem' }}>
            {project.nextDueDate ? `Next due ${formatCalendarDate(project.nextDueDate)}` : 'Nothing due'}
          </Typography>
        </Box>

        <Box sx={{ mt: 2 }}>
          <Button
            component={RouterLink}
            to={`/applications/${project.applicationId}/project`}
            variant="contained"
            disableElevation
            size="small"
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              backgroundColor: '#1B4D3E',
              '&:hover': { backgroundColor: '#163F33' },
            }}
          >
            Open project
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
