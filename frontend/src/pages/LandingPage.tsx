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
import {
  ArrowForward as ArrowIcon,
  Search as SearchIcon,
  Send as SendIcon,
  Payments as PayIcon,
} from '@mui/icons-material';
import { postings } from '../lib/demoData';
import Logo from '../components/Logo';

/**
 * Landing page — Figma content only (01), with the professional v2 styling.
 * No invented sections, stats, testimonials, or categories: hero, how it
 * works, recent postings, footer.
 */
const STEPS = [
  {
    icon: <SearchIcon />,
    title: 'Browse postings',
    text: 'Explore tasks posted by fellow Dal students — tutoring, moving help, design work and more.',
  },
  {
    icon: <SendIcon />,
    title: 'Apply',
    text: 'Send an application with a short note about why you are a good fit for the task.',
  },
  {
    icon: <PayIcon />,
    title: 'Get paid',
    text: 'Complete the task, and get paid by the poster. Build your reputation on campus.',
  },
];

export default function LandingPage() {
  const recent = postings.slice(0, 2);

  return (
    <Box sx={{ bgcolor: 'background.paper' }}>
      {/* Nav */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          bgcolor: 'rgba(255,255,255,0.85)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Container maxWidth="lg" sx={{ display: 'flex', alignItems: 'center', py: 1.75, px: { xs: 1.5, sm: 3 }, gap: { xs: 1, sm: 4 } }}>
          <RouterLink to="/" style={{ textDecoration: 'none' }}>
            <Logo />
          </RouterLink>
          <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 3.5, flexGrow: 1, justifyContent: 'center' }}>
            {[
              { label: 'Browse postings', to: '/login' },
              { label: 'How it works', to: '#how-it-works' },
              { label: 'About', to: '#about' },
            ].map((l) => (
              <Link key={l.label} href={l.to} color="text.primary" underline="none" sx={{ fontWeight: 500, fontSize: '0.9375rem', '&:hover': { color: 'primary.main' } }}>
                {l.label}
              </Link>
            ))}
          </Box>
          {/* On a phone the two buttons stay on one line each: no wrapping, smaller, and no arrow. */}
          <Box sx={{ display: 'flex', gap: 1, ml: 'auto', flexShrink: 0 }}>
            <Button component={RouterLink} to="/login" variant="text" sx={{ whiteSpace: 'nowrap', minWidth: 0, px: { xs: 1, sm: 2 } }}>
              Log in
            </Button>
            <Button
              component={RouterLink}
              to="/signup"
              variant="contained"
              endIcon={<ArrowIcon />}
              sx={{
                whiteSpace: 'nowrap',
                px: { xs: 1.25, sm: 2 },
                fontSize: { xs: '0.8125rem', sm: undefined },
                '& .MuiButton-endIcon': { display: { xs: 'none', sm: 'inherit' } },
              }}
            >
              Get Started
            </Button>
          </Box>
        </Container>
      </Box>

      {/* Hero */}
      <Container maxWidth="lg">
        <Grid container spacing={6} sx={{ py: { xs: 6, md: 10 }, alignItems: 'center' }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="h1" sx={{ fontSize: { xs: '2.5rem', md: '3.5rem' } }}>
              Find campus help.
              <br />
              <Box component="span" sx={{ color: 'primary.main' }}>
                Earn from your skills.
              </Box>
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 2.5, maxWidth: 520, fontSize: '1.0625rem' }}>
              PeerWork connects Dal students who need a hand with students who can help — from
              tutoring to moving, design to lab work.
            </Typography>
            <Box sx={{ mt: 4, display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <Button component={RouterLink} to="/signup" variant="contained" size="large" endIcon={<ArrowIcon />}>
                Get Started
              </Button>
              <Button component={RouterLink} to="/login" variant="outlined" size="large">
                Browse postings
              </Button>
            </Box>
          </Grid>

          {/* Hero: the same recent postings, presented as cards */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Box>
              {recent.map((p, i) => (
                <Card
                  key={p.id}
                  sx={{
                    mb: 2,
                    ml: i === 1 ? { xs: 0, md: 6 } : 0,
                    mr: i === 0 ? { xs: 0, md: 3 } : 0,
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    '&:hover': { transform: 'translateY(-3px)' },
                  }}
                >
                  <CardContent sx={{ p: 2.5 }}>
                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                      <Avatar sx={{ bgcolor: p.iconTint, width: 46, height: 46, fontSize: 20, borderRadius: 3 }}>{p.icon}</Avatar>
                      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Typography variant="subtitle1" sx={{ lineHeight: 1.3 }}>
                          {p.title}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {p.poster} · {p.postedAgo} · {p.location}
                        </Typography>
                      </Box>
                      <Chip label={`$${p.pricePerHour}/hr`} size="small" sx={{ bgcolor: 'secondary.main', color: 'primary.main' }} />
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          </Grid>
        </Grid>
      </Container>

      {/* How it works */}
      <Box id="how-it-works" sx={{ bgcolor: 'background.default', py: { xs: 6, md: 9 } }}>
        <Container maxWidth="lg">
          <Typography variant="h3" sx={{ mb: 4 }}>
            How it works
          </Typography>
          <Grid container spacing={3}>
            {STEPS.map((step, i) => (
              <Grid size={{ xs: 12, md: 4 }} key={step.title}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 3.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                      <Avatar sx={{ bgcolor: 'primary.main', width: 46, height: 46 }}>{step.icon}</Avatar>
                      <Typography variant="h6" color="text.disabled">
                        0{i + 1}
                      </Typography>
                    </Box>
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
      </Box>

      {/* Recent postings */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 9 } }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', mb: 4, flexWrap: 'wrap', gap: 2 }}>
          <Typography variant="h3">Recent postings</Typography>
          <Button component={RouterLink} to="/login" variant="outlined" endIcon={<ArrowIcon />}>
            View all postings
          </Button>
        </Box>
        <Grid container spacing={3}>
          {recent.map((p) => (
            <Grid size={{ xs: 12, md: 6 }} key={p.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', transition: 'transform 0.2s', '&:hover': { transform: 'translateY(-3px)' } }}>
                <CardContent sx={{ p: 3, flexGrow: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                    <Avatar sx={{ bgcolor: p.iconTint, width: 46, height: 46, fontSize: 20, borderRadius: 3 }}>{p.icon}</Avatar>
                    <Chip label={p.category} size="small" />
                  </Box>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    {p.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {p.poster} · {p.postedAgo} · {p.location}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {p.duration} · Deadline {p.deadline}
                  </Typography>
                </CardContent>
                <Box sx={{ px: 3, pb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="h6" color="primary.main">
                    ${p.pricePerHour}/hr
                  </Typography>
                  <Button component={RouterLink} to={`/postings/${p.id}`} size="small" endIcon={<ArrowIcon />}>
                    View details
                  </Button>
                </Box>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* Footer */}
      <Box id="about" sx={{ bgcolor: 'primary.main', color: 'white', py: 6 }}>
        <Container maxWidth="lg">
          <Logo light />
          <Typography variant="body2" sx={{ opacity: 0.8, mt: 2, maxWidth: 360 }}>
            The peer-to-peer job board for Dalhousie students.
          </Typography>
          <Typography variant="body2" sx={{ mt: 3, opacity: 0.6 }}>
            © 2026 PeerWork. Built by students, for students.
          </Typography>
        </Container>
      </Box>
    </Box>
  );
}
