import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Link,
  TextField,
  Typography,
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  CheckCircle as CheckIcon,
  LocationOn as LocationIcon,
  Event as EventIcon,
  Schedule as ScheduleIcon,
  Star as StarIcon,
} from '@mui/icons-material';
import { postings } from '../lib/demoData';

/** Posting details + Apply dialog. Demo data until the postings backend exists. */
export default function PostingDetailsPage() {
  const { id } = useParams();
  const posting = postings.find((p) => p.id === id);
  const [applyOpen, setApplyOpen] = useState(false);
  const [note, setNote] = useState('');
  const [applied, setApplied] = useState(false);

  if (!posting) {
    return (
      <Box>
        <Typography variant="h5">Posting not found.</Typography>
        <Link component={RouterLink} to="/">
          Back to Home
        </Link>
      </Box>
    );
  }

  const total = posting.pricePerHour * posting.estimatedHours;

  function onSubmitApply() {
    setApplied(true);
    setApplyOpen(false);
  }

  return (
    <Box>
      <Link
        component={RouterLink}
        to="/"
        underline="none"
        color="text.secondary"
        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem', fontWeight: 500, mb: 2.5 }}
      >
        <BackIcon sx={{ fontSize: 16 }} /> Back to postings
      </Link>

      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
        <Chip label={posting.category} size="small" sx={{ bgcolor: 'secondary.main', color: 'primary.main' }} />
        <Chip label={posting.commitment} size="small" variant="outlined" />
      </Box>
      <Typography variant="h3" gutterBottom>
        {posting.title}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 4, flexWrap: 'wrap' }}>
        <Avatar sx={{ width: 32, height: 32, fontSize: 12, bgcolor: 'primary.main' }}>{posting.posterInitials}</Avatar>
        <Typography variant="body2" color="text.secondary">
          {posting.poster} · {posting.postedAgo}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <LocationIcon sx={{ fontSize: 15 }} /> {posting.location}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <EventIcon sx={{ fontSize: 15 }} /> Due {posting.deadline}
        </Typography>
      </Box>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 3.5 }}>
              <Typography variant="h6" gutterBottom>
                About this job
              </Typography>
              <Typography variant="body1" color="text.secondary">
                {posting.description}
              </Typography>
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 3.5 }}>
              <Typography variant="h6" gutterBottom>
                What the poster is looking for
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
                {posting.requirements.map((r) => (
                  <Box key={r} sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
                    <CheckIcon sx={{ color: 'primary.main', fontSize: 20, mt: 0.25 }} />
                    <Typography variant="body2" color="text.secondary">
                      {r}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ mb: 3, position: { md: 'sticky' }, top: { md: 96 } }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="overline" color="text.secondary">
                Your pay
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mt: 0.5 }}>
                <Typography variant="h3" color="primary.main">
                  ${posting.pricePerHour}
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  / hour
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <ScheduleIcon sx={{ fontSize: 15 }} /> Estimated time
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {posting.estimatedHours} hrs
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Estimated total
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    ${total}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Deadline
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {posting.deadline}
                  </Typography>
                </Box>
              </Box>
              <Button
                variant="contained"
                size="large"
                fullWidth
                sx={{ mt: 3 }}
                disabled={applied}
                onClick={() => setApplyOpen(true)}
              >
                {applied ? 'Application sent ✓' : 'Apply for this job'}
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5, textAlign: 'center' }}>
                The poster typically replies within a day.
              </Typography>
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 3, display: 'flex', gap: 2, alignItems: 'center' }}>
              <Avatar sx={{ width: 56, height: 56, bgcolor: 'primary.main', fontSize: 18 }}>{posting.posterInitials}</Avatar>
              <Box>
                <Typography variant="subtitle1">{posting.poster}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {posting.posterProgram}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <StarIcon sx={{ color: '#F59E0B', fontSize: 16 }} /> 4.8 · 12 jobs completed
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Apply dialog */}
      <Dialog open={applyOpen} onClose={() => setApplyOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Apply for this posting</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            Tell the poster why you are a good fit. Keep it short and specific — mention relevant
            experience and when you are available.
          </Typography>
          <TextField
            label="Your note"
            multiline
            rows={5}
            fullWidth
            value={note}
            onChange={(e) => setNote(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            helperText={`${note.length} / 500`}
            placeholder="Hi! I'd love to help with this — I have experience with…"
            autoFocus
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setApplyOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={onSubmitApply} disabled={!note.trim()}>
            Submit application
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
