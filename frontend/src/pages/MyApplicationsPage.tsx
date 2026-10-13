import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Chip,
  Link,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { applications, postings } from '../lib/demoData';

/** My applications — per Figma (07). Demo data until the applications backend exists. */
const STATUS_COLOR: Record<string, 'warning' | 'success' | 'error'> = {
  pending: 'warning',
  accepted: 'success',
  declined: 'error',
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
      <Typography variant="h4" gutterBottom>
        My applications
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {applications.length} applications sent.
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label={`All (${counts.all})`} value="all" />
        <Tab label={`Pending (${counts.pending})`} value="pending" />
        <Tab label={`Accepted (${counts.accepted})`} value="accepted" />
        <Tab label={`Declined (${counts.declined})`} value="declined" />
      </Tabs>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {shown.map((a) => {
          const p = postings.find((x) => x.id === a.postingId);
          if (!p) return null;
          return (
            <Card key={a.id}>
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                  <Avatar sx={{ bgcolor: p.iconTint, width: 44, height: 44 }}>{p.icon}</Avatar>
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {p.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {p.poster} · Applied {a.appliedDate} · ${p.pricePerHour}/hr · {p.duration}
                    </Typography>
                  </Box>
                  <Chip
                    label={a.status.charAt(0).toUpperCase() + a.status.slice(1)}
                    color={STATUS_COLOR[a.status]}
                    size="small"
                  />
                  <Link component={RouterLink} to={`/postings/${p.id}`} variant="body2">
                    View posting
                  </Link>
                </Box>
              </CardContent>
            </Card>
          );
        })}
        {shown.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            No applications in this tab.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
