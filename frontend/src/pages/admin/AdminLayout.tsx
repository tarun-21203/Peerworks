import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/DashboardRounded';
import GavelIcon from '@mui/icons-material/GavelRounded';
import HomeIcon from '@mui/icons-material/HomeRounded';
import LogoutIcon from '@mui/icons-material/LogoutRounded';
import MenuIcon from '@mui/icons-material/MenuRounded';
import PeopleIcon from '@mui/icons-material/PeopleRounded';
import RateReviewIcon from '@mui/icons-material/RateReviewRounded';
import WorkIcon from '@mui/icons-material/WorkRounded';
import Logo from '../../components/Logo';
import { useAuth } from '../../auth/AuthContext';

/**
 * The admin nav itself, shared by the desktop sidebar and the mobile drawer.
 * onNavigate fires after any navigation so the drawer can close itself.
 */
function AdminNavContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const go = (path: string) => {
    navigate(path);
    onNavigate?.();
  };

  const handleLogout = async () => {
    await logout();
    onNavigate?.();
    navigate('/login', { replace: true });
  };

  const isDashboard = location.pathname === '/admin';
  const isUsers = location.pathname.startsWith('/admin/users');
  const isPosts = location.pathname.startsWith('/admin/posts');
  const isReviews = location.pathname.startsWith('/admin/reviews');
  const isDisputes = location.pathname.startsWith('/admin/disputes');

  const itemSx = (active: boolean) => ({
    py: 1.1,
    px: 1.75,
    borderRadius: 2,
    backgroundColor: active ? '#E7EFEA' : 'transparent',
    color: active ? '#1B4D3E' : '#374151',
    '&:hover': { backgroundColor: active ? '#E7EFEA' : '#F9FAFB' },
  });
  const iconSx = (active: boolean) => ({
    minWidth: 36,
    color: active ? '#1B4D3E' : '#4B5563',
  });
  const labelSx = (active: boolean) => ({
    fontSize: '0.925rem',
    fontWeight: active ? 600 : 500,
    letterSpacing: '-0.01em',
  });

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        height: '100%',
        py: 3.5,
        px: 2,
        boxSizing: 'border-box',
      }}
    >
      <Box>
        <Box sx={{ px: 1.5, pb: 1 }}>
          <Logo />
        </Box>
        <Typography sx={{ px: 1.5, pb: 3, color: '#6B7280', fontSize: '0.85rem' }}>
          Admin
        </Typography>

        <List sx={{ p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <ListItemButton onClick={() => go('/admin')} sx={itemSx(isDashboard)}>
            <ListItemIcon sx={iconSx(isDashboard)}>
              <DashboardIcon sx={{ fontSize: 22 }} />
            </ListItemIcon>
            <ListItemText primary={<Typography sx={labelSx(isDashboard)}>Dashboard</Typography>} />
          </ListItemButton>
          <ListItemButton onClick={() => go('/admin/users')} sx={itemSx(isUsers)}>
            <ListItemIcon sx={iconSx(isUsers)}>
              <PeopleIcon sx={{ fontSize: 22 }} />
            </ListItemIcon>
            <ListItemText primary={<Typography sx={labelSx(isUsers)}>Users</Typography>} />
          </ListItemButton>
          <ListItemButton onClick={() => go('/admin/posts')} sx={itemSx(isPosts)}>
            <ListItemIcon sx={iconSx(isPosts)}>
              <WorkIcon sx={{ fontSize: 22 }} />
            </ListItemIcon>
            <ListItemText primary={<Typography sx={labelSx(isPosts)}>Posts</Typography>} />
          </ListItemButton>
          <ListItemButton onClick={() => go('/admin/reviews')} sx={itemSx(isReviews)}>
            <ListItemIcon sx={iconSx(isReviews)}>
              <RateReviewIcon sx={{ fontSize: 22 }} />
            </ListItemIcon>
            <ListItemText primary={<Typography sx={labelSx(isReviews)}>Reviews</Typography>} />
          </ListItemButton>
          <ListItemButton onClick={() => go('/admin/disputes')} sx={itemSx(isDisputes)}>
            <ListItemIcon sx={iconSx(isDisputes)}>
              <GavelIcon sx={{ fontSize: 22 }} />
            </ListItemIcon>
            <ListItemText primary={<Typography sx={labelSx(isDisputes)}>Disputes</Typography>} />
          </ListItemButton>
        </List>
      </Box>

      <Box sx={{ pt: 2, borderTop: '1px solid #F3F4F6', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <ListItemButton
          onClick={() => go('/postings')}
          sx={{
            py: 1.1,
            px: 1.75,
            borderRadius: 2,
            color: '#374151',
            '&:hover': { backgroundColor: '#F9FAFB', color: '#111827' },
          }}
        >
          <ListItemIcon sx={{ minWidth: 36, color: '#4B5563' }}>
            <HomeIcon sx={{ fontSize: 20 }} />
          </ListItemIcon>
          <ListItemText
            primary={
              <Typography sx={{ fontSize: '0.925rem', fontWeight: 500, letterSpacing: '-0.01em' }}>
                Back to app
              </Typography>
            }
          />
        </ListItemButton>
        <ListItemButton
          onClick={handleLogout}
          sx={{
            py: 1.1,
            px: 1.75,
            borderRadius: 2,
            color: '#374151',
            '&:hover': { backgroundColor: '#F9FAFB', color: '#111827' },
          }}
        >
          <ListItemIcon sx={{ minWidth: 36, color: '#4B5563' }}>
            <LogoutIcon sx={{ fontSize: 20 }} />
          </ListItemIcon>
          <ListItemText
            primary={
              <Typography sx={{ fontSize: '0.925rem', fontWeight: 500, letterSpacing: '-0.01em' }}>
                Log out
              </Typography>
            }
          />
        </ListItemButton>
      </Box>
    </Box>
  );
}

/**
 * Shell for the admin area (US-25). Users (US-26) and Posts (US-27) sit next
 * to the Dashboard; the overview (US-28) joins as its story lands.
 * Desktop keeps the fixed sidebar; on small screens it becomes a slide-over
 * drawer opened from a top bar, so admin pages get the full phone width.
 */
export default function AdminLayout() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        minHeight: '100vh',
        backgroundColor: '#F9FAFB',
      }}
    >
      {isMobile ? (
        <>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 2,
              height: 60,
              flexShrink: 0,
              backgroundColor: '#FFFFFF',
              borderBottom: '1px solid #E5E7EB',
              position: 'sticky',
              top: 0,
              zIndex: 1100,
            }}
          >
            <IconButton onClick={() => setDrawerOpen(true)} aria-label="Open navigation menu">
              <MenuIcon sx={{ color: '#111827' }} />
            </IconButton>
            <Logo />
            <Typography sx={{ color: '#6B7280', fontSize: '0.85rem' }}>Admin</Typography>
          </Box>
          <Drawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{ '& .MuiDrawer-paper': { width: 250 } }}
          >
            <AdminNavContent onNavigate={() => setDrawerOpen(false)} />
          </Drawer>
        </>
      ) : (
        <Box
          component="nav"
          aria-label="Admin navigation"
          sx={{
            width: 250,
            flexShrink: 0,
            backgroundColor: '#FFFFFF',
            borderRight: '1px solid #E5E7EB',
            height: '100vh',
            position: 'sticky',
            top: 0,
          }}
        >
          <AdminNavContent />
        </Box>
      )}

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          px: { xs: 3, sm: 6, md: 8 },
          py: { xs: 3, sm: 5, md: 6 },
          width: '100%',
          boxSizing: 'border-box',
          overflowX: 'hidden',
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
