import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Link,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { ArrowForward as ArrowIcon, LocationOn as LocationIcon } from '@mui/icons-material';
import { applications, postings } from '../lib/demoData';

/** My applications. Demo data until the applications backend exists. */
const STATUS_STYLE: Record<string, { label: string; sx: object }> = {
  pending: {
    label: 'Pending',
    sx: { bgcolor: '#FEF3C7', color: '#92400E' },
  },
  accepted: {
    label: 'Accepted',
    sx: { bgcolor: '#DCFCE7', color: '#166534' },
  },
  declined: {
    label: 'Declined',
    sx: { bgcolor: '#FEE2E2', color: '#991B1B' },
  },
};

export default function MyApplicationsPage() {
  const [tab, setTab] = useState('all');

  const counts = {
    all: applications.length,
    pending: applications.filter((a) => a.status === 'pending').length,
    accepted: applications.filter((a) => a.status === 'accepted').length,
    declined: applications.filter((a) => a.status === 'declined').length,
  };

  const shown = applications.filter((a) => tab === 'all' || a.status === tab);

  return (
    <Box>
      <Typography variant="h3" gutterBottom>
        My applications
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3.5 }}>
        {applications.length} applications sent. Accepted ones show up here first when a poster
        picks you.
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Tab label={`All (${counts.all})`} value="all" />
        <Tab label={`Pending (${counts.pending})`} value="pending" />
        <Tab label={`Accepted (${counts.accepted})`} value="accepted" />
        <Tab label={`Declined (${counts.declined})`} value="declined" />
      </Tabs>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {shown.map((a) => {
          const p = postings.find((x) => x.id === a.postingId);
          if (!p) return null;
          const st = STATUS_STYLE[a.status];
          return (
            <Card key={a.id}>
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <Avatar sx={{ bgcolor: p.iconTint, width: 52, height: 52, fontSize: 22, borderRadius: 3 }}>{p.icon}</Avatar>
                  <Box sx={{ flexGrow: 1, minWidth: 220 }}>
                    <Typography variant="h6" sx={{ lineHeight: 1.3 }}>
                      {p.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      {p.poster} · Applied {a.appliedDate}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                      <LocationIcon sx={{ fontSize: 15 }} /> {p.location} · {p.duration} · ${p.pricePerHour}/hr
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1.5 }}>
                    <Chip label={st.label} size="small" sx={{ ...st.sx, fontWeight: 700 }} />
                    <Link component={RouterLink} to={`/postings/${p.id}`} underline="none" sx={{ display: 'flex', alignItems: 'center', gap: 0.25, fontSize: '0.875rem', fontWeight: 600 }}>
                      View posting <ArrowIcon sx={{ fontSize: 15 }} />
                    </Link>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          );
        })}
        {shown.length === 0 && (
          <Card>
            <CardContent sx={{ p: 6, textAlign: 'center' }}>
              <Typography variant="h6" gutterBottom>
                No applications here yet
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                When you apply for postings, they will show up in this tab.
              </Typography>
              <Button component={RouterLink} to="/" variant="contained">
                Browse postings
              </Button>
            </CardContent>
          </Card>
        )}
      </Box>
    </Box>
  );
}
