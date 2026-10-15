import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Link, Typography } from '@mui/material';
import { ArrowBack as BackIcon } from '@mui/icons-material';
import Logo from './Logo';

/** Shared split layout for auth screens: branded panel + centred form.
 *  The panel carries no marketing copy — visual treatment only. */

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
      </Box>

      {/* Form column */}
      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', px: { xs: 3, sm: 6 }, py: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: { xs: 'block', md: 'none' } }}>
            <Logo size={32} />
          </Box>
          <Link
            component={RouterLink}
            to="/login"
            underline="none"
            color="text.secondary"
            sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem', fontWeight: 500 }}
          >
            <BackIcon sx={{ fontSize: 16 }} /> Back to log in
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
