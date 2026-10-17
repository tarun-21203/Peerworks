import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import ProfileForm from '../components/ProfileForm';
import { useAuth } from '../auth/AuthContext';
import { apiErrorMessage } from '../lib/api';
import {
  createProfile,
  fetchMyProfile,
  fetchTagOptions,
  updateProfile,
  type Profile,
  type ProfileInput,
  type TagOptions,
} from '../lib/profileApi';

/** Create (US-04) or edit (US-06) the signed-in student's profile. */
export default function ProfileEditPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tags, setTags] = useState<TagOptions | null>(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    Promise.all([fetchMyProfile(), fetchTagOptions()])
      .then(([p, t]) => {
        setProfile(p);
        setTags(t);
      })
      .catch((err) => setLoadError(apiErrorMessage(err, 'Could not load your profile.')));
  }, []);

  if (loadError) return <Alert severity="error">{loadError}</Alert>;
  if (!tags) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const isNew = profile === null;
  const initial: ProfileInput = {
    name: profile?.name ?? user?.name ?? '',
    department: profile?.department ?? '',
    bio: profile?.bio ?? '',
    interestIds: profile?.interests.map((t) => t.id) ?? [],
    skillIds: profile?.skills.map((t) => t.id) ?? [],
  };

  async function save(input: ProfileInput) {
    await (isNew ? createProfile(input) : updateProfile(input));
    // Refresh the signed-in user so the shell sees the new name and profile status.
    await refreshUser();
    // A new profile unlocks the feed, so continue there; edits return to the profile.
    navigate(isNew ? '/postings' : '/profile');
  }

  return (
    <Box>
      <Typography variant="h3" gutterBottom>
        {isNew ? 'Complete your profile' : 'Edit profile'}
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3.5, maxWidth: 640 }}>
        Add your department and interests so postings can be matched to you.
      </Typography>
      {(isNew || state?.incomplete) && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Home, posting and applying unlock once your profile is complete. Fill in the required
          fields below to continue to the postings feed.
        </Alert>
      )}
      <Card>
        <CardContent sx={{ p: { xs: 3, md: 4 } }}>
          <ProfileForm
            initial={initial}
            tags={tags}
            submitLabel={isNew ? 'Create profile' : 'Save changes'}
            onSubmit={save}
            onCancel={profile?.active ? () => navigate('/profile') : undefined}
          />
        </CardContent>
      </Card>
    </Box>
  );
}
