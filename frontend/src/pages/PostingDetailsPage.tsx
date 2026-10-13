import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Link,
  TextField,
  Typography,
} from '@mui/material';
import { postings } from '../lib/demoData';

/** Posting details + Apply dialog, per Figma (05, 06). Demo data until the postings backend exists. */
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
      <Link component={RouterLink} to="/" sx={{ display: 'inline-block', mb: 2 }}>
        ← Back
      </Link>
      <Typography variant="h4" gutterBottom>
        {posting.title}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <Avatar sx={{ width: 32, height: 32 }}>{posting.posterInitials}</Avatar>
        <Typography variant="body2" color="text.secondary">
          {posting.poster} · {posting.postedAgo} · {posting.location}
        </Typography>
      </Box>

      <Grid container spacing={3}>
        <Grid size={{xs: 12, md: 8}}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                About this job
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {posting.description}
              </Typography>
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Requirements
              </Typography>
              <Box component="ul" sx={{ pl: 2.5, m: 0 }}>
                {posting.requirements.map((r) => (
                  <Typography key={r} component="li" variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    {r}
                  </Typography>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{xs: 12, md: 4}}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Summary
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="body2">Price: ${posting.pricePerHour}/hr</Typography>
                <Typography variant="body2">Estimated hours: {posting.estimatedHours}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Total estimate: ${total}
                </Typography>
                <Typography variant="body2">Deadline: {posting.deadline}</Typography>
                <Typography variant="body2">Location: {posting.location}</Typography>
                <Typography variant="body2">Category: {posting.category}</Typography>
                <Typography variant="body2">Commitment: {posting.commitment}</Typography>
              </Box>
              <Button
                variant="contained"
                fullWidth
                sx={{ mt: 2 }}
                disabled={applied}
                onClick={() => setApplyOpen(true)}
              >
                {applied ? 'Applied ✓' : 'Apply'}
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                The poster typically replies quickly.
              </Typography>
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 3, display: 'flex', gap: 2, alignItems: 'center' }}>
              <Avatar sx={{ width: 56, height: 56 }}>{posting.posterInitials}</Avatar>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  {posting.poster}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {posting.posterProgram}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  ★ 4.8 · 12 jobs completed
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
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Tell the poster why you are a good fit. Keep it short and specific.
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
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setApplyOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={onSubmitApply} disabled={!note.trim()}>
            Submit
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
