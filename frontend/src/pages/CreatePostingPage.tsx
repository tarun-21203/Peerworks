import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';

/**
 * Create posting form. The Figma has no completed form frame for this
 * screen — fields are the ones implied by the Details/Home screens.
 * UI-only until the postings backend exists.
 */
const CATEGORIES = ['Web Development', 'Tutoring', 'Moving Help', 'Design', 'Study Partner', 'Other'];

export default function CreatePostingPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('');
  const [deadline, setDeadline] = useState('');
  const [location, setLocation] = useState('');
  const [commitment, setCommitment] = useState('One-time');
  const [saved, setSaved] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => navigate('/postings'), 1200);
  }

  return (
    <Box>
      <Typography variant="h3" gutterBottom>
        Create a posting
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3.5, maxWidth: 640 }}>
        Describe the task you need help with. Be specific about what is involved and what fair
        pay looks like — good postings get applications within a day.
      </Typography>
      <Card>
        <CardContent sx={{ p: { xs: 3, md: 4 } }}>
          <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box>
              <Typography variant="subtitle1" gutterBottom>
                The task
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField
                  label="Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  fullWidth
                  placeholder="e.g. Help building a personal portfolio website"
                />
                <TextField
                  label="Description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  multiline
                  rows={5}
                  fullWidth
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                  helperText={`${description.length} / 500 — say what needs doing, what you already have, and what “done” looks like.`}
                />
                <FormControl fullWidth required>
                  <InputLabel>Category</InputLabel>
                  <Select value={category} label="Category" onChange={(e) => setCategory(e.target.value)}>
                    {CATEGORIES.map((c) => (
                      <MenuItem key={c} value={c}>
                        {c}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            </Box>

            <Box>
              <Typography variant="subtitle1" gutterBottom>
                Pay &amp; schedule
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <TextField
                  label="Price per hour ($)"
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  sx={{ flex: 1, minWidth: 160 }}
                />
                <TextField
                  label="Duration (e.g. 4–6 hours)"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  required
                  sx={{ flex: 1, minWidth: 160 }}
                />
              </Box>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 2 }}>
                <TextField
                  label="Deadline"
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  required
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ flex: 1, minWidth: 160 }}
                />
                <TextField
                  label="Location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  required
                  placeholder="Remote or Halifax, NS"
                  sx={{ flex: 1, minWidth: 160 }}
                />
              </Box>
              <FormControl fullWidth sx={{ mt: 2 }}>
                <InputLabel>Commitment</InputLabel>
                <Select value={commitment} label="Commitment" onChange={(e) => setCommitment(e.target.value)}>
                  <MenuItem value="One-time">One-time</MenuItem>
                  <MenuItem value="Recurring">Recurring</MenuItem>
                </Select>
              </FormControl>
            </Box>

            <Box
              sx={{
                display: 'flex',
                gap: 1.5,
                pt: 2,
                borderTop: '1px solid',
                borderColor: 'divider',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'center' }}>
                Your posting goes live immediately.
              </Typography>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button type="button" variant="text" onClick={() => navigate('/')}>
                  Cancel
                </Button>
                <Button type="submit" variant="contained" size="large">
                  {saved ? 'Posting created ✓' : 'Publish posting'}
                </Button>
              </Box>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
