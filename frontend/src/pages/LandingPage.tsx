import { Link as RouterLink } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Grid,
  Link,
  Typography,
} from '@mui/material';
import { postings } from '../lib/demoData';

/** Landing page — per the Figma design (01). */
const STEPS = [
  {
    num: '1',
    title: 'Browse postings',
    text: 'Explore tasks posted by fellow Dal students — tutoring, moving help, design work and more.',
  },
  {
    num: '2',
    title: 'Apply',
    text: 'Send an application with a short note about why you are a good fit for the task.',
  },
  {
    num: '3',
    title: 'Get paid',
    text: 'Complete the task, and get paid by the poster. Build your reputation on campus.',
  },
];

export default function LandingPage() {
  const recent = postings.slice(0, 2);
  return (
    <Box sx={{ bgcolor: 'background.default' }}>
      {/* Top bar */}
      <Box
        sx={{
          bgcolor: 'background.paper',
          borderBottom: '1px solid',
          borderColor: 'divider',
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <Container maxWidth="lg" sx={{ display: 'flex', alignItems: 'center', py: 2, gap: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32 }}>P</Avatar>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              PeerWork
            </Typography>
          </Box>
          <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 3, flexGrow: 1, justifyContent: 'center' }}>
            <Link component={RouterLink} to="/" color="text.primary" underline="none">
              Browse postings
            </Link>
            <Link href="#how-it-works" color="text.primary" underline="none">
              How it works
            </Link>
            <Link href="#about" color="text.primary" underline="none">
              About
            </Link>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
            <Button component={RouterLink} to="/login" variant="text">
              Log in
            </Button>
            <Button component={RouterLink} to="/signup" variant="contained" sx={{ borderRadius: 999 }}>
              Get Started
            </Button>
          </Box>
        </Container>
      </Box>

      {/* Hero */}
      <Container maxWidth="lg" sx={{ textAlign: 'center', py: { xs: 6, md: 10 } }}>
        <Chip label="For Dalhousie students" color="success" sx={{ mb: 3, bgcolor: 'secondary.main', color: 'primary.main' }} />
        <Typography variant="h2" component="h1" sx={{ fontWeight: 700, maxWidth: 700, mx: 'auto' }}>
          Find campus help. Earn from your skills.
        </Typography>
        <Typography variant="h6" color="text.secondary" sx={{ mt: 2, maxWidth: 600, mx: 'auto', fontWeight: 400 }}>
          PeerWork connects Dal students who need a hand with students who can help — from tutoring
          to moving, design to lab work.
        </Typography>
        <Box sx={{ mt: 4, display: 'flex', gap: 2, justifyContent: 'center' }}>
          <Button component={RouterLink} to="/signup" variant="contained" size="large">
            Get Started
          </Button>
          <Button component={RouterLink} to="/" variant="outlined" size="large">
            Browse postings
          </Button>
        </Box>
      </Container>

      {/* How it works */}
      <Container maxWidth="lg" id="how-it-works" sx={{ pb: 8 }}>
        <Grid container spacing={3}>
          {STEPS.map((step) => (
            <Grid size={{xs: 12, md: 4}} key={step.num}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Avatar sx={{ bgcolor: 'primary.main', mb: 2 }}>{step.num}</Avatar>
                  <Typography variant="h6" gutterBottom>
                    {step.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {step.text}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* Recent postings */}
      <Container maxWidth="lg" sx={{ pb: 8 }}>
        <Typography variant="h4" gutterBottom>
          Recent postings
        </Typography>
        <Grid container spacing={3}>
          {recent.map((p) => (
            <Grid size={{xs: 12, md: 6}} key={p.id}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    <Avatar sx={{ bgcolor: p.iconTint, width: 48, height: 48, fontSize: 22 }}>{p.icon}</Avatar>
                    <Box sx={{ flexGrow: 1 }}>
                      <Typography variant="h6">{p.title}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {p.poster} · {p.postedAgo}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {p.duration} · ${p.pricePerHour}/hr · {p.category}
                      </Typography>
                    </Box>
                    <Chip label={p.category} size="small" />
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
        <Box sx={{ textAlign: 'center', mt: 4 }}>
          <Button component={RouterLink} to="/" variant="contained" size="large">
            View all postings
          </Button>
        </Box>
      </Container>

      {/* Footer */}
      <Box id="about" sx={{ bgcolor: 'primary.main', color: 'white', py: 6 }}>
        <Container maxWidth="lg">
          <Grid container spacing={4}>
            <Grid size={{xs: 12, md: 5}}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <Avatar sx={{ bgcolor: 'white', color: 'primary.main', width: 32, height: 32 }}>P</Avatar>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  PeerWork
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                The peer-to-peer job board for Dalhousie students.
              </Typography>
            </Grid>
            {[
              { heading: 'Product', links: ['Browse postings', 'Post a job', 'How it works'] },
              { heading: 'Support', links: ['Help centre', 'Safety tips', 'Contact us'] },
              { heading: 'Legal', links: ['Terms', 'Privacy', 'Community guidelines'] },
            ].map((col) => (
              <Grid size={{xs: 6, md: 2}} key={col.heading}>
                <Typography variant="subtitle2" sx={{ mb: 1.5, fontWeight: 600 }}>
                  {col.heading}
                </Typography>
                {col.links.map((l) => (
                  <Typography key={l} variant="body2" sx={{ opacity: 0.8, mb: 0.5 }}>
                    {l}
                  </Typography>
                ))}
              </Grid>
            ))}
          </Grid>
          <Typography variant="body2" sx={{ mt: 4, opacity: 0.6 }}>
            © 2026 PeerWork. Built by students, for students.
          </Typography>
        </Container>
      </Box>
    </Box>
  );
}
