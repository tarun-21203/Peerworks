import { Link as RouterLink } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Link,
  Typography,
} from '@mui/material';
import { Add as AddIcon, People as PeopleIcon } from '@mui/icons-material';
import { postings } from '../lib/demoData';

/** My postings. Demo data until the postings backend exists. */
export default function MyPostingsPage() {
  const mine = postings.filter((p) => p.applicants !== undefined);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 3.5 }}>
        <Box>
          <Typography variant="h3" gutterBottom>
            My postings
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {mine.length} postings live · {mine.reduce((s, p) => s + (p.applicants ?? 0), 0)} applicants total
          </Typography>
        </Box>
        <Button component={RouterLink} to="/create-posting" variant="contained" startIcon={<AddIcon />}>
          New posting
        </Button>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {mine.map((p) => (
          <Card key={p.id}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <Avatar sx={{ bgcolor: p.iconTint, width: 52, height: 52, fontSize: 22, borderRadius: 3 }}>{p.icon}</Avatar>
                <Box sx={{ flexGrow: 1, minWidth: 220 }}>
                  <Typography variant="h6" sx={{ lineHeight: 1.3 }}>
                    {p.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Posted {p.postedAgo} · ${p.pricePerHour}/hr · {p.duration} · Due {p.deadline}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
                    <Chip label="Open" size="small" sx={{ bgcolor: '#DCFCE7', color: '#166534', fontWeight: 700 }} />
                    {(p.awaitingReview ?? 0) > 0 && (
                      <Chip
                        label={`${p.awaitingReview} awaiting review`}
                        size="small"
                        sx={{ bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 700 }}
                      />
                    )}
                    <Chip
                      label={`${p.applicants} applicant${p.applicants === 1 ? '' : 's'}`}
                      size="small"
                      variant="outlined"
                      icon={<PeopleIcon sx={{ fontSize: 14 }} />}
                    />
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
                  <Button variant="contained" size="small">
                    View applicants
                  </Button>
                  <Link component={RouterLink} to={`/postings/${p.id}`} variant="body2" underline="none" sx={{ fontWeight: 600 }}>
                    Open posting
                  </Link>
                  <Link href="#" variant="body2" underline="none" color="text.secondary" onClick={(e) => e.preventDefault()}>
                    Mark as filled
                  </Link>
                </Box>
              </Box>
            </CardContent>
          </Card>
        ))}
        {mine.length === 0 && (
          <Card>
            <CardContent sx={{ p: 6, textAlign: 'center' }}>
              <Typography variant="h6" gutterBottom>
                No postings yet
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Post a job when you need a hand — it takes about a minute.
              </Typography>
              <Button component={RouterLink} to="/create-posting" variant="contained">
                Create your first posting
              </Button>
            </CardContent>
          </Card>
        )}
      </Box>
    </Box>
  );
}
