import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  InputAdornment,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/SearchRounded';
import Layout from '../components/Layout';
import PostingCard from '../components/PostingCard';
import { apiErrorMessage } from '../lib/api';
import { fetchMyProfile } from '../lib/profileApi';
import { postingService } from '../services/postingService';
import type { PostingSummary } from '../types';

const DOMAIN_OPTIONS = ['All', 'Software', 'Data Science', 'Design', 'Research', 'Tutoring'];
const COMMITMENT_OPTIONS = [
  { label: 'Any commitment', value: 'ALL' },
  { label: 'Part-time', value: 'PART_TIME' },
  { label: 'Flexible', value: 'FLEXIBLE' },
  { label: 'One-time', value: 'ONE_TIME' },
];

interface FeedResult {
  key: string;
  postings: PostingSummary[];
  error: string | null;
}

export default function BrowsePostingsPage() {
  const navigate = useNavigate();
  // The last feed answer, tagged with the filters it was for (see feedKey below).
  const [feed, setFeed] = useState<FeedResult | null>(null);
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [selectedCommitment, setSelectedCommitment] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  // US-13: the feed starts filtered by the student's profile interests (null while loading).
  const [interestNames, setInterestNames] = useState<string[] | null>(null);
  const [matchInterests, setMatchInterests] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    fetchMyProfile()
      .then((profile) => {
        if (active) setInterestNames(profile ? profile.interests.map((tag) => tag.name) : []);
      })
      .catch(() => {
        // Without the profile the feed simply shows everything.
        if (active) setInterestNames([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasInterests = interestNames !== null && interestNames.length > 0;
  const interestFilterOn = matchInterests && hasInterests;

  const showAllPostings = () => {
    setMatchInterests(false);
    setSelectedDomain('All');
  };

  const selectDomain = (domain: string) => {
    setMatchInterests(false);
    setSelectedDomain(domain);
  };

  const selectMyInterests = () => {
    setMatchInterests(true);
    setSelectedDomain('All');
  };

  // The feed is loading until an answer for exactly the current filters has arrived, so a
  // change of filter shows the spinner without resetting state inside the effect.
  const feedKey = JSON.stringify([selectedDomain, selectedCommitment, searchQuery, interestFilterOn]);
  const currentFeed = feed?.key === feedKey ? feed : null;
  const loading = currentFeed === null;
  const postings = currentFeed?.postings ?? [];
  const error = currentFeed?.error ?? null;

  useEffect(() => {
    // Wait for the profile so the first request already uses the interests.
    if (interestNames === null) return;

    let active = true;

    const timer = setTimeout(() => {
      postingService
        .getOpenPostings({
          domain: selectedDomain,
          commitmentType: selectedCommitment,
          search: searchQuery,
          matchInterests: interestFilterOn,
        })
        .then((data) => {
          if (active) setFeed({ key: feedKey, postings: data, error: null });
        })
        .catch((err: unknown) => {
          if (active) {
            const message = apiErrorMessage(err, 'Could not load postings. Please try again.');
            setFeed({ key: feedKey, postings: [], error: message });
          }
        });
    }, searchQuery.trim() ? 200 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [feedKey, selectedDomain, selectedCommitment, searchQuery, interestNames, interestFilterOn]);

  return (
    <Layout>
      {/* Page Header */}
      <Box sx={{ mb: 3.5 }}>
        <Typography
          variant="h4"
          sx={{
            fontWeight: 800,
            fontSize: { xs: '1.75rem', sm: '2.1rem' },
            color: '#111827',
            letterSpacing: '-0.025em',
          }}
        >
          Open postings
        </Typography>
        <Typography
          sx={{
            color: '#6B7280',
            fontSize: '1rem',
            mt: 0.5,
          }}
        >
          Find a project that fits your skills and your schedule.
        </Typography>
      </Box>

      {/* Search and Commitment row matching Image 1 */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
          mb: 2.5,
          alignItems: 'stretch',
        }}
      >
        {/* Search input */}
        <Box sx={{ flexGrow: 1 }}>
          <TextField
            fullWidth
            placeholder="Search by title, skill or keyword"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: '#9CA3AF', fontSize: 22 }} />
                  </InputAdornment>
                ),
                sx: {
                  backgroundColor: '#FFFFFF',
                  borderRadius: '12px',
                  height: 56,
                  fontSize: '0.95rem',
                  '& fieldset': {
                    borderColor: '#E5E7EB',
                  },
                  '&:hover fieldset': {
                    borderColor: '#D1D5DB',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: '#1B4D3E',
                    borderWidth: 1.5,
                  },
                },
              },
            }}
          />
        </Box>

        {/* Commitment dropdown container matching Image 1 */}
        <Box
          sx={{
            backgroundColor: '#FFFFFF',
            borderRadius: '12px',
            border: '1px solid #E5E7EB',
            px: 2,
            py: 0.85,
            minWidth: { xs: 'auto', sm: 190 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            '&:hover': {
              borderColor: '#D1D5DB',
            },
          }}
        >
          <Typography
            sx={{
              fontSize: '0.725rem',
              color: '#6B7280',
              fontWeight: 500,
              lineHeight: 1,
              mb: 0.25,
            }}
          >
            Commitment
          </Typography>
          <Select
            value={selectedCommitment}
            onChange={(e) => setSelectedCommitment(e.target.value)}
            variant="standard"
            disableUnderline
            sx={{
              fontSize: '0.925rem',
              fontWeight: 600,
              color: '#111827',
              '& .MuiSelect-select': {
                p: 0,
              },
            }}
          >
            {COMMITMENT_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </Select>
        </Box>
      </Box>

      {/* Domain Pills Filter */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1.25,
          mb: 3.5,
        }}
      >
        {hasInterests && (
          <Box
            component="button"
            type="button"
            aria-pressed={interestFilterOn}
            onClick={selectMyInterests}
            sx={pillSx(interestFilterOn)}
          >
            My interests
          </Box>
        )}
        {DOMAIN_OPTIONS.map((domain) => {
          const isSelected = !interestFilterOn && selectedDomain === domain;
          return (
            <Box
              key={domain}
              component="button"
              type="button"
              aria-pressed={isSelected}
              onClick={() => selectDomain(domain)}
              sx={pillSx(isSelected)}
            >
              {domain}
            </Box>
          );
        })}
      </Box>

      {/* US-13: say what the feed is filtered by, and how to widen it */}
      {interestFilterOn ? (
        <Alert
          severity="info"
          sx={{ mb: 2.5, borderRadius: '12px', alignItems: 'center' }}
          action={
            <Button color="inherit" size="small" onClick={showAllPostings}>
              Show all postings
            </Button>
          }
        >
          Showing postings for your interests: {interestNames?.join(', ')}
        </Alert>
      ) : interestNames !== null && !hasInterests ? (
        <Alert
          severity="info"
          sx={{ mb: 2.5, borderRadius: '12px', alignItems: 'center' }}
          action={
            <Button color="inherit" size="small" onClick={() => navigate('/profile/edit')}>
              Add interests
            </Button>
          }
        >
          Add interests to your profile to see the most relevant postings first.
        </Alert>
      ) : null}

      {/* Postings List */}
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress sx={{ color: '#1B4D3E' }} />
        </Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : postings.length === 0 ? (
        <Box
          sx={{
            backgroundColor: '#FFFFFF',
            borderRadius: '12px',
            border: '1px solid #E5E7EB',
            p: { xs: 3, sm: 6 },
            textAlign: 'center',
          }}
        >
          <Typography sx={{ color: '#6B7280', fontSize: '1rem' }}>
            {interestFilterOn
              ? 'No open postings match your interests right now.'
              : 'No postings found matching your filters.'}
          </Typography>
          {interestFilterOn && (
            <Button
              variant="outlined"
              onClick={showAllPostings}
              sx={{ mt: 2, borderRadius: '9999px', color: '#1B4D3E', borderColor: '#1B4D3E' }}
            >
              See all postings
            </Button>
          )}
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {postings.map((posting) => (
            <PostingCard
              key={posting.id}
              posting={posting}
              onClick={() => navigate(`/postings/${posting.id}`)}
            />
          ))}
        </Box>
      )}
    </Layout>
  );
}

function pillSx(isSelected: boolean) {
  return {
    px: 2.25,
    py: 0.85,
    borderRadius: '9999px',
    border: isSelected ? '1px solid #1B4D3E' : '1px solid #E5E7EB',
    backgroundColor: isSelected ? '#1B4D3E' : '#FFFFFF',
    color: isSelected ? '#FFFFFF' : '#374151',
    fontSize: '0.875rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    outline: 'none',
    '&:hover': {
      backgroundColor: isSelected ? '#13382D' : '#F9FAFB',
      borderColor: isSelected ? '#13382D' : '#D1D5DB',
    },
  };
}
