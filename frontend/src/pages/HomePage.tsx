import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  TextField,
  Typography,
} from '@mui/material';
import {
  Search as SearchIcon,
  LocationOn as LocationIcon,
  Schedule as ScheduleIcon,
  Event as EventIcon,
  ArrowForward as ArrowIcon,
  SearchOff as EmptyIcon,
  Add as AddIcon,
} from '@mui/icons-material';
import { postings } from '../lib/demoData';
import { useAuth } from '../auth/AuthContext';

/** Home — posting feed with search, category chips and commitment toggle. */
export default function HomePage() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [commitment, setCommitment] = useState('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(postings.map((p) => p.category)))],
    [],
  );
  const commitments = ['All', 'One-time', 'Recurring'];

  const filtered = postings.filter((p) => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
    const matchesCategory = category === 'All' || p.category === category;
    const matchesCommitment = commitment === 'All' || p.commitment === commitment;
    return matchesQuery && matchesCategory && matchesCommitment;
  });

  const firstName = user?.name?.split(' ')[0] ?? 'there';

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 3.5 }}>
        <Box>
          <Typography variant="h3">Hello, {firstName}</Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
            {filtered.length} open posting{filtered.length === 1 ? '' : 's'} from fellow Dal students.
          </Typography>
        </Box>
        <Button component={RouterLink} to="/create-posting" variant="contained" startIcon={<AddIcon />}>
          Post a job
        </Button>
      </Box>

      {/* Search */}
      <TextField
        fullWidth
        placeholder="Search postings — try “tutoring” or “website”…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        slotProps={{ input: { startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} /> } }}
        sx={{
          mb: 2.5,
          '& .MuiOutlinedInput-root': { borderRadius: 3, py: 0.5, boxShadow: '0 1px 2px rgba(17,24,39,0.05)' },
        }}
      />

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
        {categories.map((c) => (
          <Chip
            key={c}
            label={c}
            clickable
            onClick={() => setCategory(c)}
            color={category === c ? 'primary' : 'default'}
            variant={category === c ? 'filled' : 'outlined'}
            sx={{ fontWeight: 600 }}
          />
        ))}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3.5, flexWrap: 'wrap' }}>
        <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
          Commitment:
        </Typography>
        {commitments.map((c) => (
          <Chip
            key={c}
            label={c}
            clickable
            size="small"
            onClick={() => setCommitment(c)}
            color={commitment === c ? 'primary' : 'default'}
            variant={commitment === c ? 'filled' : 'outlined'}
          />
        ))}
        {(query || category !== 'All' || commitment !== 'All') && (
          <Button
            variant="text"
            size="small"
            onClick={() => {
              setQuery('');
              setCategory('All');
              setCommitment('All');
            }}
            sx={{ ml: 1 }}
          >
            Clear filters
          </Button>
        )}
      </Box>

      {/* Feed */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {filtered.map((p) => (
          <Card
            key={p.id}
            sx={{
              transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
              '&:hover': {
                transform: 'translateY(-2px)',
                borderColor: 'primary.main',
                boxShadow: '0 4px 8px rgba(17,24,39,0.05), 0 16px 36px -18px rgba(17,24,39,0.22)',
              },
            }}
          >
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-start' }}>
                <Avatar sx={{ bgcolor: p.iconTint, width: 54, height: 54, fontSize: 24, borderRadius: 3, flexShrink: 0 }}>
                  {p.icon}
                </Avatar>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <Typography variant="h6" sx={{ lineHeight: 1.3 }}>
                      {p.title}
                    </Typography>
                    <Chip label={p.category} size="small" variant="outlined" sx={{ flexShrink: 0 }} />
                  </Box>
                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 1 }}>
                    <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <LocationIcon sx={{ fontSize: 15 }} /> {p.location}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <ScheduleIcon sx={{ fontSize: 15 }} /> {p.duration}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <EventIcon sx={{ fontSize: 15 }} /> Due {p.deadline}
                    </Typography>
                  </Box>
                </Box>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  mt: 2.5,
                  pt: 2.5,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                  flexWrap: 'wrap',
                  gap: 2,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Avatar sx={{ width: 32, height: 32, fontSize: 12, bgcolor: 'primary.main' }}>
                    {p.posterInitials}
                  </Avatar>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                      {p.poster}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {p.postedAgo}
                    </Typography>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="h6" color="primary.main" sx={{ lineHeight: 1 }}>
                      ${p.pricePerHour}/hr
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      est. ${p.pricePerHour * p.estimatedHours} total
                    </Typography>
                  </Box>
                  <Button component={RouterLink} to={`/postings/${p.id}`} variant="contained" size="small" endIcon={<ArrowIcon />}>
                    View details
                  </Button>
                </Box>
              </Box>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <Card>
            <CardContent sx={{ p: 6, textAlign: 'center' }}>
              <Avatar sx={{ bgcolor: 'secondary.main', color: 'primary.main', width: 56, height: 56, mx: 'auto', mb: 2 }}>
                <EmptyIcon />
              </Avatar>
              <Typography variant="h6" gutterBottom>
                No postings match your filters
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Try a different search term or clear the filters to see everything.
              </Typography>
              <Button
                variant="outlined"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                  setCommitment('All');
                }}
              >
                Clear filters
              </Button>
            </CardContent>
          </Card>
        )}
      </Box>
    </Box>
  );
}
