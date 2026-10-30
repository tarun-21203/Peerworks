import { createTheme } from '@mui/material/styles';

/**
 * PeerWork design system v2 — professional, calm, trustworthy.
 *
 * Brand: deep forest green on warm off-white neutrals. Inter throughout,
 * tight heading tracking, soft layered shadows, generous radii. The aim is
 * a product that looks considered rather than templated.
 */
const GREEN = '#1B4332';
const GREEN_DARK = '#12291F';
const GREEN_MID = '#2E5C46';
const GREEN_TINT = '#EAF3EC';
const INK = '#111827';
const INK_SOFT = '#5B6472';
const BORDER = '#E7E5E0';
const PAPER_BG = '#F7F7F4';

export const peerworkTheme = createTheme({
  palette: {
    primary: {
      main: GREEN,
      dark: GREEN_DARK,
      light: GREEN_MID,
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: GREEN_TINT,
      contrastText: GREEN,
    },
    background: {
      default: PAPER_BG,
      paper: '#FFFFFF',
    },
    text: {
      primary: INK,
      secondary: INK_SOFT,
      disabled: '#9AA1AD',
    },
    // contrastText is the text colour on `main`, so it must be white: a dark
    // shade here renders dark text on a dark background on filled chips and
    // buttons (that was the admin postings status-tag feedback).
    success: { main: '#15803D', light: '#DCFCE7', contrastText: '#FFFFFF' },
    warning: { main: '#B45309', light: '#FEF3C7', contrastText: '#FFFFFF' },
    error: { main: '#B91C1C', light: '#FEE2E2', contrastText: '#FFFFFF' },
    info: { main: '#1D4ED8', light: '#DBEAFE', contrastText: '#FFFFFF' },
    divider: BORDER,
  },
  typography: {
    fontFamily: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    h1: { fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.08 },
    h2: { fontWeight: 800, letterSpacing: '-0.025em', lineHeight: 1.12 },
    h3: { fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.2 },
    h4: { fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.25 },
    h5: { fontWeight: 700, letterSpacing: '-0.015em', lineHeight: 1.3 },
    h6: { fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.35 },
    subtitle1: { fontWeight: 600, letterSpacing: '-0.01em' },
    subtitle2: { fontWeight: 600, letterSpacing: '-0.005em' },
    body1: { fontSize: '0.9375rem', lineHeight: 1.6 },
    body2: { fontSize: '0.875rem', lineHeight: 1.55 },
    button: { fontWeight: 600, textTransform: 'none', letterSpacing: '-0.01em' },
    caption: { fontSize: '0.75rem', lineHeight: 1.45 },
    overline: { fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: PAPER_BG, color: INK },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          padding: '10px 20px',
          fontSize: '0.9375rem',
          boxShadow: 'none',
          '&:active': { transform: 'translateY(0px)' },
        },
        sizeSmall: { padding: '7px 14px', fontSize: '0.875rem' },
        sizeLarge: { padding: '13px 26px', fontSize: '1rem' },
        contained: {
          backgroundColor: GREEN,
          boxShadow: '0 1px 2px rgba(17,24,39,0.15)',
          '&:hover': {
            backgroundColor: GREEN_MID,
            boxShadow: '0 6px 16px -6px rgba(27,67,50,0.45)',
            transform: 'translateY(-1px)',
          },
        },
        outlined: {
          borderColor: '#D9D6CF',
          color: INK,
          '&:hover': { borderColor: '#A8A29E', backgroundColor: '#FAFAF8' },
        },
        text: {
          color: GREEN,
          '&:hover': { backgroundColor: GREEN_TINT },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: `1px solid ${BORDER}`,
          boxShadow: '0 1px 2px rgba(17,24,39,0.04), 0 10px 30px -18px rgba(17,24,39,0.18)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: { borderRadius: 16 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: 999, fontWeight: 600 },
        sizeSmall: { height: 26, fontSize: '0.75rem' },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: '#FFFFFF',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: '#D9D6CF' },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#A8A29E' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: GREEN,
            borderWidth: 1.5,
            boxShadow: '0 0 0 4px rgba(27,67,50,0.10)',
          },
        },
        input: { padding: '12px 14px' },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: { color: INK_SOFT, '&.Mui-focused': { color: GREEN } },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { backgroundColor: GREEN, height: 3, borderRadius: 3 },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.9375rem',
          color: INK_SOFT,
          '&.Mui-selected': { color: GREEN },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: 20, border: `1px solid ${BORDER}` },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: { borderRadius: 10 },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 12, fontWeight: 500 },
      },
    },
    MuiAvatar: {
      styleOverrides: {
        root: { fontWeight: 700 },
      },
    },
  },
});
