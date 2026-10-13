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
import { postings } from '../lib/demoData';

/** My postings — per Figma (08). Demo data until the postings backend exists. */
export default function MyPostingsPage() {
  const mine = postings.filter((p) => p.applicants !== undefined);

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        My postings
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {mine.length} postings live.
      </Typography>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {mine.map((p) => (
          <Card key={p.id}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                <Avatar sx={{ bgcolor: p.iconTint, width: 44, height: 44 }}>{p.icon}</Avatar>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {p.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Posted {p.postedAgo} · ${p.pricePerHour}/hr · {p.duration} · {p.applicants} applicant
                    {p.applicants === 1 ? '' : 's'}
                  </Typography>
                </Box>
                <Chip label="Open" color="success" size="small" />
                {(p.awaitingReview ?? 0) > 0 && (
                  <Chip label={`${p.awaitingReview} awaiting review`} color="warning" size="small" />
                )}
                <Button variant="contained" size="small">
                  View applicants
                </Button>
                <Link component={RouterLink} to={`/postings/${p.id}`} variant="body2">
                  Open posting
                </Link>
                <Link href="#" variant="body2" onClick={(e) => e.preventDefault()}>
                  Mark as filled
                </Link>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>
    </Box>
  );
}
