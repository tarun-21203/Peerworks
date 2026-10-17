import { useEffect, useState } from 'react';
import { Navigate, Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Typography,
} from '@mui/material';
import { Email as EmailIcon, School as SchoolIcon } from '@mui/icons-material';
import { apiErrorMessage } from '../lib/api';
import { fetchMyProfile, type Profile, type Tag } from '../lib/profileApi';

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

function TagList({ title, tags, filled }: { title: string; tags: Tag[]; filled?: boolean }) {
  return (
    <>
      <Typography variant="subtitle2" sx={{ mb: 1.25 }}>
        {title}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
        {tags.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            None added yet.
          </Typography>
        )}
        {tags.map((t) =>
          filled ? (
            <Chip key={t.id} label={t.name} sx={{ bgcolor: 'secondary.main', color: 'primary.main', fontWeight: 600 }} />
          ) : (
            <Chip key={t.id} label={t.name} variant="outlined" />
          ),
        )}
      </Box>
    </>
  );
}

/** The signed-in student's profile (US-04, US-06). */
export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchMyProfile()
      .then(setProfile)
      .catch((err) => setError(apiErrorMessage(err, 'Could not load your profile.')));
  }, []);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (profile === undefined) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (profile === null) return <Navigate to="/profile/edit" replace />;

  return (
    <Box>
      <Typography variant="h3" gutterBottom>
        Profile
      </Typography>

      {!profile.active && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Your profile is incomplete. Add a department and at least one interest so postings can be
          matched to you.
        </Alert>
      )}

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: { xs: 3, md: 4 }, display: 'flex', gap: 3, alignItems: 'center', flexWrap: 'wrap' }}>
          <Avatar sx={{ width: 88, height: 88, bgcolor: 'primary.main', fontSize: 30 }}>
            {initials(profile.name)}
          </Avatar>
          <Box sx={{ flexGrow: 1, minWidth: 220 }}>
            <Typography variant="h4">{profile.name}</Typography>
            {profile.department && (
              <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.5 }}>
                <SchoolIcon sx={{ fontSize: 16 }} /> {profile.department}
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.5 }}>
              <EmailIcon sx={{ fontSize: 16 }} /> {profile.email}
            </Typography>
          </Box>
          <Button variant="outlined" component={RouterLink} to="/profile/edit">
            Edit profile
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: 3.5 }}>
          <Typography variant="h6" gutterBottom>
            About
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3.5 }}>
            {profile.bio || 'No bio yet.'}
          </Typography>
          <TagList title="Interests" tags={profile.interests} filled />
          <TagList title="Skills" tags={profile.skills} />
        </CardContent>
      </Card>
    </Box>
  );
}
