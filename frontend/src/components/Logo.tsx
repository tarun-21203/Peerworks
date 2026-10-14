import { Box, Typography } from '@mui/material';

export default function Logo() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Left ring */}
        <circle
          cx="12"
          cy="16"
          r="8"
          stroke="#F59E0B"
          strokeWidth="3.2"
        />
        {/* Right ring */}
        <circle
          cx="20"
          cy="16"
          r="8"
          stroke="#1B4D3E"
          strokeWidth="3.2"
        />
      </svg>
      <Typography
        variant="h6"
        sx={{
          fontWeight: 700,
          color: '#111827',
          letterSpacing: '-0.02em',
          fontSize: '1.25rem',
        }}
      >
        PeerWork
      </Typography>
    </Box>
  );
}
