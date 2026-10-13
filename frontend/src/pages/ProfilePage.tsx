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
import { Email as EmailIcon, School as SchoolIcon } from '@mui/icons-material';
import { profile } from '../lib/demoData';

/** Profile. Demo data until the profile backend exists. */
export default function ProfilePage() {
  return (
    <Box>
      <Typography variant="h3" gutterBottom>
        Profile
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3.5 }}>
        This is how other students see you when you post or apply.
      </Typography>

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: { xs: 3, md: 4 }, display: 'flex', gap: 3, alignItems: 'center', flexWrap: 'wrap' }}>
          <Avatar sx={{ width: 88, height: 88, bgcolor: 'primary.main', fontSize: 30 }}>
            {profile.initials}
          </Avatar>
          <Box sx={{ flexGrow: 1, minWidth: 220 }}>
            <Typography variant="h4">{profile.name}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.5 }}>
              <SchoolIcon sx={{ fontSize: 16 }} /> {profile.program}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.5 }}>
              <EmailIcon sx={{ fontSize: 16 }} /> {profile.email}
            </Typography>
          </Box>
          <Button variant="outlined">Edit profile</Button>
        </CardContent>
      </Card>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3.5 }}>
              <Typography variant="h6" gutterBottom>
                About
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ mb: 3.5 }}>
                {profile.about}
              </Typography>
              <Typography variant="subtitle2" sx={{ mb: 1.25 }}>
                Interests
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
                {profile.interests.map((i) => (
                  <Chip key={i} label={i} sx={{ bgcolor: 'secondary.main', color: 'primary.main', fontWeight: 600 }} />
                ))}
              </Box>
              <Typography variant="subtitle2" sx={{ mb: 1.25 }}>
                Skills
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {profile.skills.map((s) => (
                  <Chip key={s} label={s} variant="outlined" />
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3.5 }}>
              <Typography variant="h6" gutterBottom>
                Reputation
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mt: 1 }}>
                <Typography variant="h2" color="primary.main">
                  4.8
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  / 5 · 12 reviews
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                Rated by students you have worked with. Complete jobs and communicate clearly to
                keep it high.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Typography variant="h6" sx={{ mt: 4, mb: 2 }}>
        Activity
      </Typography>
      <Grid container spacing={2}>
        {profile.stats.map((s) => (
          <Grid size={{ xs: 6, sm: 4, md: 2.4 }} key={s.label}>
            <Card>
              <CardContent sx={{ textAlign: 'center', p: 2.5 }}>
                <Typography variant="h4" color="primary.main">
                  {s.value}
                </Typography>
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
