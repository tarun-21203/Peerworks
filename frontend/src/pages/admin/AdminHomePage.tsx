import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowForwardRounded,
  HandshakeRounded,
  PeopleRounded,
  WorkRounded,
} from '@mui/icons-material';
import { Box, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import { useAuth } from '../../auth/AuthContext';
import { adminService, type AdminOverview } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';

/**
 * US-25: admin home — the landing page of the admin area.
 * US-28: the overview dashboard (users / posts / matches), fetched on load.
 * Counts are computed live on each visit; the cards below link to the
 * matching admin pages.
 */
export default function AdminHomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getOverview()
      .then(setOverview)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load overview. Please try again.')))
      .finally(() => setLoading(false));
  }, []);

  const stats = overview
    ? [
        {
          label: 'Users',
          value: overview.userCount,
          detail: 'Registered accounts',
          icon: <PeopleRounded sx={{ fontSize: 24 }} />,
          tint: '#E7EFEA',
          accent: '#1B4D3E',
        },
        {
          label: 'Posts',
          value: overview.postingCount,
          detail: 'Open, filled and closed',
          icon: <WorkRounded sx={{ fontSize: 24 }} />,
          tint: '#E0EBF5',
          accent: '#1D4ED8',
        },
        {
          label: 'Matches',
          value: overview.matchCount,
          detail: 'Accepted applications',
          icon: <HandshakeRounded sx={{ fontSize: 24 }} />,
          tint: '#EDE9FE',
          accent: '#5B21B6',
        },
      ]
    : [];

  const links = [
    {
      title: 'Users',
      detail: 'See every registered user and their postings.',
      to: '/admin/users',
    },
    {
      title: 'Posts',
      detail: 'See every post, open and filled, exactly as students see it.',
      to: '/admin/posts',
    },
    {
      title: 'Reviews',
      detail: 'Review user feedback and moderate inappropriate content.',
      to: '/admin/reviews',
    },
    {
      title: 'Disputes',
      detail: 'Decide payment disputes: release to the applicant or refund the poster.',
      to: '/admin/disputes',
    },
  ];

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        Dashboard
      </Typography>
      <Typography sx={{ color: '#6B7280', mb: 1 }}>
        Live overview of the PeerWork platform.
      </Typography>
      <Typography sx={{ color: '#6B7280', mb: 4 }}>
        Signed in as {user?.name} ({user?.email}).
      </Typography>

      {loading ? (
        <CircularProgress size={28} />
      ) : error ? (
        <Typography sx={{ color: '#B91C1C' }}>{error}</Typography>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 3 }}>
            {stats.map((stat) => (
              <Card
                key={stat.label}
                elevation={0}
                sx={{
                  flex: '1 1 220px',
                  border: '1px solid #E5E7EB',
                  borderTop: `4px solid ${stat.accent}`,
                  borderRadius: 3,
                  backgroundColor: '#FFFFFF',
                }}
              >
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                    <Box
                      sx={{
                        width: 44,
                        height: 44,
                        borderRadius: 2,
                        backgroundColor: stat.tint,
                        color: stat.accent,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {stat.icon}
                    </Box>
                    <Typography
                      sx={{
                        color: '#6B7280',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                      }}
                    >
                      {stat.label}
                    </Typography>
                  </Box>
                  <Typography variant="h3" sx={{ fontWeight: 800, color: '#111827', mb: 0.5 }}>
                    {stat.value}
                  </Typography>
                  <Typography sx={{ color: '#6B7280', fontSize: '0.9rem' }}>{stat.detail}</Typography>
                </CardContent>
              </Card>
            ))}
          </Box>

          <Typography sx={{ color: '#6B7280', mb: 1.5 }}>
            Counts are computed live on each visit.
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {links.map((link) => (
              <Card
                key={link.to}
                elevation={0}
                onClick={() => navigate(link.to)}
                sx={{
                  flex: '1 1 300px',
                  border: '1px solid #E5E7EB',
                  borderRadius: 3,
                  backgroundColor: '#FFFFFF',
                  cursor: 'pointer',
                  '&:hover': { borderColor: '#1B4D3E', backgroundColor: '#F9FAFB' },
                }}
              >
                <CardContent
                  sx={{
                    p: 3,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 700, color: '#111827', mb: 0.5 }}>
                      {link.title}
                    </Typography>
                    <Typography sx={{ color: '#6B7280', fontSize: '0.9rem' }}>
                      {link.detail}
                    </Typography>
                  </Box>
                  <ArrowForwardRounded sx={{ color: '#1B4D3E', flexShrink: 0 }} />
                </CardContent>
              </Card>
            ))}
          </Box>
        </>
      )}
    </Box>
  );
}
