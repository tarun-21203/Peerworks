import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Avatar, Box, Link, Typography } from '@mui/material';
import { Check as CheckIcon, ArrowBack as BackIcon } from '@mui/icons-material';
import Logo from './Logo';

/** Shared split layout for auth screens: branded panel + centred form. */
const POINTS = [
  'Dal students only — sign up with your @dal.ca email',
  'Post a job or apply in minutes, no resumes needed',
  'Build a reputation that follows you across campus',
];

export default function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.paper' }}>
      {/* Brand panel */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '46%',
          maxWidth: 620,
          flexShrink: 0,
          p: 6,
          color: 'white',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(160deg, #1B4332 0%, #12291F 100%)',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            width: 420,
            height: 420,
            borderRadius: '50%',
            bgcolor: 'rgba(255,255,255,0.06)',
            top: -140,
            right: -140,
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            width: 300,
            height: 300,
            borderRadius: '50%',
            bgcolor: 'rgba(255,255,255,0.05)',
            bottom: -80,
            left: -80,
          }}
        />
        <Box sx={{ position: 'relative' }}>
          <Logo light />
        </Box>
        <Box sx={{ position: 'relative', maxWidth: 440 }}>
          <Typography variant="h3" sx={{ mb: 2.5 }}>
            Work that fits student life.
          </Typography>
          <Typography variant="body1" sx={{ opacity: 0.8, mb: 4 }}>
            The peer-to-peer job board for Dalhousie students. Hire a classmate, or earn from your
            skills — right here on campus.
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            {POINTS.map((p) => (
              <Box key={p} sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                <Avatar sx={{ width: 24, height: 24, bgcolor: 'rgba(255,255,255,0.16)', color: 'white' }}>
                  <CheckIcon sx={{ fontSize: 15 }} />
                </Avatar>
                <Typography variant="body2" sx={{ opacity: 0.9 }}>
                  {p}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
        <Box sx={{ position: 'relative', borderTop: '1px solid rgba(255,255,255,0.15)', pt: 3 }}>
          <Typography variant="body2" sx={{ opacity: 0.9, fontStyle: 'italic', mb: 1.5 }}>
            “I posted a tutoring request in the morning and had three applications by lunch.”
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.65 }}>
            Sara M. · Psychology, 2nd year
          </Typography>
        </Box>
      </Box>

      {/* Form column */}
      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', px: { xs: 3, sm: 6 }, py: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: { xs: 'block', md: 'none' } }}>
            <Logo size={32} />
          </Box>
          <Link
            component={RouterLink}
            to="/"
            underline="none"
            color="text.secondary"
            sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem', fontWeight: 500 }}
          >
            <BackIcon sx={{ fontSize: 16 }} /> Back to home
          </Link>
        </Box>
        <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center' }}>
          <Box sx={{ width: '100%', maxWidth: 440, mx: 'auto', py: 4 }}>
            <Typography variant="h3" gutterBottom>
              {title}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 3.5 }}>
              {subtitle}
            </Typography>
            {children}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
