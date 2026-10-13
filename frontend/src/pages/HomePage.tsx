import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { postings } from '../lib/demoData';
import { useAuth } from '../auth/AuthContext';

/** Home — posting list with search and filters, per Figma (04). */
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

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Hello, {user?.name?.split(' ')[0] ?? 'there'} 👋
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {filtered.length} new posting{filtered.length === 1 ? '' : 's'} for you.
      </Typography>

      <TextField
        fullWidth
        placeholder="Search postings…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        slotProps={{ input: { startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} /> } }}
        sx={{ mb: 2 }}
      />
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Category</InputLabel>
          <Select value={category} label="Category" onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Commitment</InputLabel>
          <Select value={commitment} label="Commitment" onChange={(e) => setCommitment(e.target.value)}>
            {commitments.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Button
          variant="text"
          onClick={() => {
            setQuery('');
            setCategory('All');
            setCommitment('All');
          }}
        >
          Clear filters
        </Button>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {filtered.map((p) => (
          <Card key={p.id}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <Avatar sx={{ bgcolor: p.iconTint, width: 48, height: 48, fontSize: 22 }}>{p.icon}</Avatar>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="h6">{p.title}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {p.poster} · {p.postedAgo}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {p.duration} · ${p.pricePerHour}/hr · {p.location}
                  </Typography>
                </Box>
                <Chip label={p.category} size="small" />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                <Button component={RouterLink} to={`/postings/${p.id}`} variant="contained">
                  View details
                </Button>
              </Box>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            No postings match your filters.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
