import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  Typography,
} from '@mui/material';
import { profile } from '../lib/demoData';

/** Profile — per Figma (09). Demo data until the profile backend exists. */
export default function ProfilePage() {
  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Profile
      </Typography>

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: 3, display: 'flex', gap: 2.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Avatar sx={{ width: 80, height: 80, bgcolor: 'primary.main', fontSize: 28 }}>
            {profile.initials}
          </Avatar>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h5">{profile.name}</Typography>
            <Typography variant="body2" color="text.secondary">
              {profile.program}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {profile.email}
            </Typography>
          </Box>
          <Button variant="outlined">Edit profile</Button>
        </CardContent>
      </Card>

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            About
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {profile.about}
          </Typography>
          <Typography variant="subtitle2" sx={{ mt: 3, mb: 1 }}>
            Interests
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {profile.interests.map((i) => (
              <Chip key={i} label={i} variant="outlined" />
            ))}
          </Box>
          <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
            Skills
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {profile.skills.map((s) => (
              <Chip key={s} label={s} />
            ))}
          </Box>
        </CardContent>
      </Card>

      <Typography variant="h6" gutterBottom>
        Activity
      </Typography>
      <Grid container spacing={2}>
        {profile.stats.map((s) => (
          <Grid size={{xs: 6, sm: 4, md: 2.4}} key={s.label}>
            <Card>
              <CardContent sx={{ textAlign: 'center', p: 2 }}>
                <Typography variant="h4">{s.value}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {s.label}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
