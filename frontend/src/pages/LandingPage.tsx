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
  Star as StarIcon,
  Shield as ShieldIcon,
  Bolt as BoltIcon,
  School as SchoolIcon,
} from '@mui/icons-material';
import { postings } from '../lib/demoData';
import Logo from '../components/Logo';

/** Landing page — professional marketing page for PeerWork. */
const STEPS = [
  {
    icon: <SearchIcon />,
    title: 'Browse postings',
    text: 'Explore tasks posted by fellow Dal students — tutoring, moving help, design work, lab support and more.',
  },
  {
    icon: <SendIcon />,
    title: 'Apply in minutes',
    text: 'Send an application with a short note about why you are a good fit. No resumes, no cover letters.',
  },
  {
    icon: <PayIcon />,
    title: 'Do the work, get paid',
    text: 'Complete the task and get paid by the poster — then build your reputation on campus.',
  },
];

const CATEGORIES = [
  { icon: '💻', name: 'Web Development', count: 42 },
  { icon: '📊', name: 'Tutoring', count: 68 },
  { icon: '📦', name: 'Moving Help', count: 35 },
  { icon: '🎨', name: 'Design', count: 27 },
  { icon: '🔬', name: 'Lab & Research', count: 19 },
  { icon: '📚', name: 'Study Partner', count: 51 },
];

const PERKS = [
  {
    icon: <ShieldIcon />,
    title: 'Dal students only',
    text: 'Everyone on PeerWork signs up with a @dal.ca email, so you always know who you are working with.',
  },
  {
    icon: <BoltIcon />,
    title: 'Fast by design',
    text: 'Most postings get their first application within a day. Post in the morning, get help by the evening.',
  },
  {
    icon: <SchoolIcon />,
    title: 'Built for campus life',
    text: 'One-time gigs, recurring sessions, remote or on campus — work that fits around your classes.',
  },
];

export default function LandingPage() {
  const featured = postings.slice(0, 3);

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
        <Container maxWidth="lg" sx={{ display: 'flex', alignItems: 'center', py: 1.75, gap: 4 }}>
          <RouterLink to="/" style={{ textDecoration: 'none' }}>
            <Logo />
          </RouterLink>
          <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 3.5, flexGrow: 1, justifyContent: 'center' }}>
            {[
              { label: 'Browse postings', to: '/' },
              { label: 'How it works', to: '#how-it-works' },
              { label: 'Categories', to: '#categories' },
              { label: 'About', to: '#about' },
            ].map((l) => (
              <Link key={l.label} href={l.to} color="text.primary" underline="none" sx={{ fontWeight: 500, fontSize: '0.9375rem', '&:hover': { color: 'primary.main' } }}>
                {l.label}
              </Link>
            ))}
          </Box>
          <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
            <Button component={RouterLink} to="/login" variant="text">
              Log in
            </Button>
            <Button component={RouterLink} to="/signup" variant="contained" endIcon={<ArrowIcon />}>
              Get started
            </Button>
          </Box>
        </Container>
      </Box>

      {/* Hero */}
      <Container maxWidth="lg">
        <Grid container spacing={6} sx={{ py: { xs: 6, md: 10 }, alignItems: 'center' }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Chip
              label="Now live for Dalhousie students"
              sx={{ mb: 3, bgcolor: 'secondary.main', color: 'primary.main', fontWeight: 700 }}
            />
            <Typography variant="h1" sx={{ fontSize: { xs: '2.5rem', md: '3.5rem' } }}>
              Hire a classmate.
              <br />
              <Box component="span" sx={{ color: 'primary.main' }}>
                Earn from your skills.
              </Box>
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 2.5, maxWidth: 520, fontSize: '1.0625rem' }}>
              PeerWork is Dalhousie&apos;s peer-to-peer job board. Students who need a hand meet
              students who can help — from tutoring to moving, design to lab work.
            </Typography>
            <Box sx={{ mt: 4, display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <Button component={RouterLink} to="/signup" variant="contained" size="large" endIcon={<ArrowIcon />}>
                Get started free
              </Button>
              <Button component={RouterLink} to="/" variant="outlined" size="large">
                Browse postings
              </Button>
            </Box>
            <Box sx={{ mt: 5, display: 'flex', gap: 4 }}>
              {[
                { value: '1,150+', label: 'Jobs posted' },
                { value: '$38k+', label: 'Earned by students' },
                { value: '4.9 / 5', label: 'Average rating' },
              ].map((s) => (
                <Box key={s.label}>
                  <Typography variant="h5">{s.value}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {s.label}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Grid>

          {/* Hero cards */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Box sx={{ position: 'relative' }}>
              {featured.slice(0, 2).map((p, i) => (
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
              <Card sx={{ bgcolor: 'primary.main', color: 'white', border: 'none', maxWidth: 300 }}>
                <CardContent sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: 'white' }}>
                    <PayIcon fontSize="small" />
                  </Avatar>
                  <Box>
                    <Typography variant="subtitle2">Payment sent · $110</Typography>
                    <Typography variant="caption" sx={{ opacity: 0.75 }}>
                      Portfolio website — completed yesterday
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Box>
          </Grid>
        </Grid>
      </Container>

      {/* How it works */}
      <Box id="how-it-works" sx={{ bgcolor: 'background.default', py: { xs: 6, md: 9 } }}>
        <Container maxWidth="lg">
          <Typography variant="overline" color="primary.main">
            How it works
          </Typography>
          <Typography variant="h3" sx={{ mt: 1, mb: 1.5, maxWidth: 560 }}>
            From posting to paid in three steps
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 5, maxWidth: 560 }}>
            No applications, no interviews, no waiting weeks. PeerWork is built for how students
            actually find help.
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

      {/* Categories */}
      <Container maxWidth="lg" id="categories" sx={{ py: { xs: 6, md: 9 } }}>
        <Typography variant="overline" color="primary.main">
          Categories
        </Typography>
        <Typography variant="h3" sx={{ mt: 1, mb: 4 }}>
          What students need help with
        </Typography>
        <Grid container spacing={2.5}>
          {CATEGORIES.map((c) => (
            <Grid size={{ xs: 6, md: 4 }} key={c.name}>
              <Card
                sx={{
                  height: '100%',
                  cursor: 'pointer',
                  transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
                  '&:hover': { transform: 'translateY(-3px)', borderColor: 'primary.main' },
                }}
              >
                <CardContent sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Avatar sx={{ bgcolor: 'secondary.main', width: 48, height: 48, fontSize: 22, borderRadius: 3 }}>
                    {c.icon}
                  </Avatar>
                  <Box>
                    <Typography variant="subtitle1">{c.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {c.count} open postings
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* Featured postings */}
      <Box sx={{ bgcolor: 'background.default', py: { xs: 6, md: 9 } }}>
        <Container maxWidth="lg">
          <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', mb: 4, flexWrap: 'wrap', gap: 2 }}>
            <Box>
              <Typography variant="overline" color="primary.main">
                Fresh this week
              </Typography>
              <Typography variant="h3" sx={{ mt: 1 }}>
                Featured postings
              </Typography>
            </Box>
            <Button component={RouterLink} to="/" variant="outlined" endIcon={<ArrowIcon />}>
              View all postings
            </Button>
          </Box>
          <Grid container spacing={3}>
            {featured.map((p) => (
              <Grid size={{ xs: 12, md: 4 }} key={p.id}>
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
      </Box>

      {/* Why PeerWork */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 9 } }}>
        <Typography variant="overline" color="primary.main">
          Why PeerWork
        </Typography>
        <Typography variant="h3" sx={{ mt: 1, mb: 5, maxWidth: 560 }}>
          A job board that actually understands student life
        </Typography>
        <Grid container spacing={3}>
          {PERKS.map((perk) => (
            <Grid size={{ xs: 12, md: 4 }} key={perk.title}>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Avatar sx={{ bgcolor: 'secondary.main', color: 'primary.main', width: 46, height: 46, flexShrink: 0 }}>
                  {perk.icon}
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" gutterBottom>
                    {perk.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {perk.text}
                  </Typography>
                </Box>
              </Box>
            </Grid>
          ))}
        </Grid>

        {/* Testimonial */}
        <Card sx={{ mt: 7, bgcolor: 'primary.main', color: 'white', border: 'none', overflow: 'hidden' }}>
          <CardContent sx={{ p: { xs: 4, md: 6 } }}>
            <Box sx={{ display: 'flex', gap: 0.5, mb: 2 }}>
              {[1, 2, 3, 4, 5].map((s) => (
                <StarIcon key={s} sx={{ color: '#FBBF24', fontSize: 20 }} />
              ))}
            </Box>
            <Typography variant="h5" sx={{ maxWidth: 720, fontWeight: 600 }}>
              “I posted a tutoring request on Monday morning and had three applications by lunch.
              PeerWork is now the first place I look when I need help — and the first place I
              check when I want to earn.”
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 3 }}>
              <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white' }}>SM</Avatar>
              <Box>
                <Typography variant="subtitle2">Sara M.</Typography>
                <Typography variant="caption" sx={{ opacity: 0.75 }}>
                  Psychology, 2nd year · 6 jobs completed
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Container>

      {/* CTA */}
      <Container maxWidth="lg" sx={{ pb: { xs: 6, md: 9 } }}>
        <Box
          sx={{
            borderRadius: 4,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.default',
            px: { xs: 4, md: 8 },
            py: { xs: 5, md: 7 },
            textAlign: 'center',
          }}
        >
          <Typography variant="h3" gutterBottom>
            Ready to earn from your skills?
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 520, mx: 'auto', mb: 4 }}>
            Join with your @dal.ca email. Set up your profile in two minutes and start browsing
            postings today.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button component={RouterLink} to="/signup" variant="contained" size="large" endIcon={<ArrowIcon />}>
              Create your account
            </Button>
            <Button component={RouterLink} to="/" variant="outlined" size="large">
              Browse postings
            </Button>
          </Box>
        </Box>
      </Container>

      {/* Footer */}
      <Box id="about" sx={{ bgcolor: 'primary.main', color: 'white', py: 7 }}>
        <Container maxWidth="lg">
          <Grid container spacing={4}>
            <Grid size={{ xs: 12, md: 5 }}>
              <Logo light />
              <Typography variant="body2" sx={{ opacity: 0.75, mt: 2, maxWidth: 320 }}>
                The peer-to-peer job board for Dalhousie students. Hire a classmate, or earn from
                your skills.
              </Typography>
            </Grid>
            {[
              { heading: 'Product', links: ['Browse postings', 'Post a job', 'How it works'] },
              { heading: 'Support', links: ['Help centre', 'Safety tips', 'Contact us'] },
              { heading: 'Legal', links: ['Terms', 'Privacy', 'Community guidelines'] },
            ].map((col) => (
              <Grid size={{ xs: 6, md: 2 }} key={col.heading}>
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
                  {col.heading}
                </Typography>
                {col.links.map((l) => (
                  <Typography key={l} variant="body2" sx={{ opacity: 0.75, mb: 0.75 }}>
                    {l}
                  </Typography>
                ))}
              </Grid>
            ))}
          </Grid>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 5, pt: 3, borderTop: '1px solid rgba(255,255,255,0.15)', flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="body2" sx={{ opacity: 0.6 }}>
              © 2026 PeerWork. Built by students, for students.
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.6 }}>
              Dalhousie University · Halifax, NS
            </Typography>
          </Box>
        </Container>
      </Box>
    </Box>
  );
}
