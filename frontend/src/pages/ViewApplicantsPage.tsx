import { useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Card,
  CardContent,
  CircularProgress,
  Link,
  Typography,
} from '@mui/material';
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined';
import Layout from '../components/Layout';
import { applicationService } from '../services/applicationService';
import { apiErrorMessage } from '../lib/api';
import type { Application } from '../types';

const cardSx = { border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' };

type ApplicantsResult = {
  postingId: string;
  applicants: Application[];
  error: string;
};

export default function ApplicantsPage() {
  const { id } = useParams<{ id: string }>();
  const invalidPostingId = !id || !/^[1-9]\d*$/.test(id);
  const [result, setResult] = useState<ApplicantsResult | null>(null);

  useEffect(() => {
    if (invalidPostingId || !id) return;

    let active = true;
    applicationService
      .getPostingApplications(id)
      .then((data) => {
        if (active) setResult({ postingId: id, applicants: data, error: '' });
      })
      .catch((requestError: unknown) => {
        if (active) {
          setResult({
            postingId: id,
            applicants: [],
            error: apiErrorMessage(requestError, 'Could not load applicants. Please try again.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id, invalidPostingId]);

  const currentResult = result?.postingId === id ? result : null;
  const applicants = currentResult?.applicants ?? [];
  const error = currentResult?.error ?? '';
  const loading = !invalidPostingId && currentResult === null;

  return (
    <Layout>
      <Box sx={{ maxWidth: 960 }}>
        <Link
          component={RouterLink}
          to="/my-postings"
          underline="none"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.75,
            color: '#1B4D3E',
            fontWeight: 600,
            mb: 2,
          }}
        >
          <ArrowBackOutlinedIcon fontSize="small" />
          My postings
        </Link>

        <Box sx={{ mb: 3.5 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
            Applicant review
          </Typography>
          {!loading && !error && (
            <Typography sx={{ color: '#374151' }}>
              {applicants.length} {applicants.length === 1 ? 'applicant' : 'applicants'}
            </Typography>
          )}
        </Box>

        {invalidPostingId && <Alert severity="error">Invalid posting.</Alert>}

        {!invalidPostingId && loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}

        {!invalidPostingId && !loading && error && <Alert severity="error">{error}</Alert>}

        {!invalidPostingId && !loading && !error && applicants.length === 0 && (
          <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ fontWeight: 700, color: '#111827', mb: 1 }}>
                No applicants yet
              </Typography>
              <Typography sx={{ color: '#6B7280' }}>
                Applicants will appear here when students apply to this posting.
              </Typography>
            </CardContent>
          </Card>
        )}

        {!invalidPostingId && !loading && !error && applicants.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {applicants.map((applicant) => (
              <Card key={applicant.id} elevation={0} sx={cardSx}>
                <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2.5 }}>
                  <Avatar sx={{ bgcolor: '#E7F0EC', color: '#1B4D3E', fontWeight: 700 }}>
                    {getInitials(applicant.applicantName)}
                  </Avatar>
                  <Box>
                    <Typography sx={{ fontWeight: 700, color: '#111827' }}>
                      {applicant.applicantName}
                    </Typography>
                    <Typography sx={{ color: '#6B7280', fontSize: '0.875rem' }}>
                      {applicant.applicantDepartment || 'Department not provided'}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>
        )}
      </Box>
    </Layout>
  );
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}