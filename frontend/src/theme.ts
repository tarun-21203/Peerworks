import { createTheme } from '@mui/material/styles';

/**
 * PeerWork design system, from the Figma file
 * "PeerWork – UI Design (Material UI)".
 *
 * Brand: deep forest green. Page: very pale grey-green.
 * Cards: white with a light-grey border and gentle shadow.
 */
export const peerworkTheme = createTheme({
  palette: {
    primary: {
      main: '#1B4332', // deep forest green
      dark: '#142F24',
      light: '#2D5A3D',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#E8F0E8', // pale mint / grey-green (sidebar active row)
      contrastText: '#1B4332',
    },
    background: {
      default: '#F4F7F4', // very pale grey-green
      paper: '#FFFFFF',
    },
    text: {
      primary: '#1A1A1A',
      secondary: '#6B7280',
      disabled: '#9CA3AF',
    },
    success: { main: '#22C55E' },
    warning: { main: '#F59E0B' },
    error: { main: '#EF4444' },
    divider: '#E5E7EB',
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontWeight: 700 },
    h2: { fontWeight: 700 },
    h3: { fontWeight: 700 },
    h4: { fontWeight: 700 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    button: { fontWeight: 600, textTransform: 'none' },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: 'none',
          fontWeight: 600,
        },
        containedPrimary: {
          backgroundColor: '#1B4332',
          '&:hover': { backgroundColor: '#142F24' },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          border: '1px solid #E5E7EB',
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: 999, fontWeight: 600 },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
            backgroundColor: '#FFFFFF',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: { borderRadius: 14 },
      },
    },
  },
});
