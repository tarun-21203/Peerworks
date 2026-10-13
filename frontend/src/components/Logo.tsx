import { Box, Typography } from '@mui/material';

/** PeerWork wordmark: green rounded tile + wordmark. `light` for dark backgrounds. */
export default function Logo({ light = false, size = 38 }: { light?: boolean; size?: number }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
      <Box
        sx={{
          width: size,
          height: size,
          borderRadius: 11,
          bgcolor: light ? '#FFFFFF' : 'primary.main',
          color: light ? 'primary.main' : '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 800,
          fontSize: size * 0.55,
          letterSpacing: '-0.02em',
          boxShadow: light ? 'none' : '0 6px 14px -6px rgba(27,67,50,0.6)',
        }}
      >
        P
      </Box>
      <Box sx={{ lineHeight: 1 }}>
        <Typography
          variant="h6"
          sx={{
            fontWeight: 800,
            letterSpacing: '-0.02em',
            color: light ? '#FFFFFF' : 'text.primary',
            fontSize: 19,
          }}
        >
          PeerWork
        </Typography>
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            letterSpacing: '0.14em',
            color: light ? 'rgba(255,255,255,0.65)' : 'text.secondary',
          }}
        >
          DALHOUSIE
        </Typography>
      </Box>
    </Box>
  );
}
