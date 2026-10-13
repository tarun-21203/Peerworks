import type { ReactNode } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Box,
  Button,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import {
  Home as HomeIcon,
  AddCircleOutlined as CreateIcon,
  Assignment as ApplicationsIcon,
  WorkOutlined as PostingsIcon,
  Person as ProfileIcon,
  Notifications as NotificationsIcon,
  Logout as LogoutIcon,
  Add as AddIcon,
} from '@mui/icons-material';
import { useAuth } from '../auth/AuthContext';
import Logo from './Logo';

/** Authenticated app shell: refined sidebar + slim top bar + centred content. */
const NAV = [
  { label: 'Home', path: '/', icon: <HomeIcon fontSize="small" /> },
  { label: 'Create posting', path: '/create-posting', icon: <CreateIcon fontSize="small" /> },
  { label: 'My applications', path: '/applications', icon: <ApplicationsIcon fontSize="small" /> },
  { label: 'My postings', path: '/postings', icon: <PostingsIcon fontSize="small" /> },
  { label: 'Profile', path: '/profile', icon: <ProfileIcon fontSize="small" /> },
  { label: 'Notifications', path: '/notifications', icon: <NotificationsIcon fontSize="small" />, badge: 2 },
];

const TITLES: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Home', subtitle: 'Postings from fellow Dal students' },
  '/create-posting': { title: 'Create posting', subtitle: 'Describe the help you need' },
  '/applications': { title: 'My applications', subtitle: 'Track what you applied for' },
  '/postings': { title: 'My postings', subtitle: 'Manage your open postings' },
  '/profile': { title: 'Profile', subtitle: 'How others see you on PeerWork' },
  '/notifications': { title: 'Notifications', subtitle: 'Updates on your postings and applications' },
};

export default function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const page = TITLES[location.pathname] ?? TITLES['/'];

  async function onLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Sidebar */}
      <Box
        sx={{
          width: 268,
          flexShrink: 0,
          bgcolor: 'background.paper',
          borderRight: '1px solid',
          borderColor: 'divider',
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          position: 'sticky',
          top: 0,
          height: '100vh',
          px: 2,
          py: 2.5,
        }}
      >
        <Box sx={{ px: 1, mb: 3 }}>
          <Logo />
        </Box>

        <Button
          component={RouterLink}
          to="/create-posting"
          variant="contained"
          startIcon={<AddIcon />}
          fullWidth
          sx={{ mb: 3 }}
        >
          Post a job
        </Button>

        <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, mb: 1 }}>
          Menu
        </Typography>
        <List sx={{ flexGrow: 1, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {NAV.map((item) => {
            const active = location.pathname === item.path;
            return (
              <ListItemButton
                key={item.path}
                component={RouterLink}
                to={item.path}
                selected={active}
                sx={{
                  py: 1.1,
                  px: 1.5,
                  ...(active && {
                    bgcolor: 'secondary.main',
                    color: 'primary.main',
                    '&:hover': { bgcolor: 'secondary.main' },
                  }),
                  '& .MuiListItemText-primary': { fontWeight: active ? 700 : 600, fontSize: '0.9375rem' },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36, color: active ? 'primary.main' : 'text.secondary' }}>
                  {item.badge ? (
                    <Badge badgeContent={item.badge} color="error" sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 17, minWidth: 17 } }}>
                      {item.icon}
                    </Badge>
                  ) : (
                    item.icon
                  )}
                </ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            );
          })}
        </List>

        {user && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              p: 1.5,
              borderRadius: 3,
              bgcolor: 'background.default',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Avatar sx={{ width: 38, height: 38, bgcolor: 'primary.main', fontSize: 15 }}>
              {user.name.charAt(0)}
            </Avatar>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="subtitle2" noWrap>
                {user.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap>
                {user.email}
              </Typography>
            </Box>
            <IconButton size="small" onClick={onLogout} aria-label="Log out" title="Log out">
              <LogoutIcon fontSize="small" />
            </IconButton>
          </Box>
        )}
      </Box>

      {/* Main column */}
      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Top bar */}
        <Box
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 10,
            bgcolor: 'rgba(247,247,244,0.85)',
            backdropFilter: 'blur(10px)',
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              px: { xs: 2, md: 4 },
              py: 1.75,
              maxWidth: 1140,
              mx: 'auto',
              width: '100%',
            }}
          >
            <Box sx={{ display: { xs: 'block', md: 'none' } }}>
              <Logo size={32} />
            </Box>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
                {page.title}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
                {page.subtitle}
              </Typography>
            </Box>
            <IconButton
              component={RouterLink}
              to="/notifications"
              aria-label="Notifications"
              sx={{ bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}
            >
              <Badge badgeContent={2} color="error" sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}>
                <NotificationsIcon fontSize="small" />
              </Badge>
            </IconButton>
            <Avatar
              component={RouterLink}
              to="/profile"
              sx={{ width: 38, height: 38, bgcolor: 'primary.main', fontSize: 15, cursor: 'pointer' }}
            >
              {user?.name?.charAt(0) ?? 'P'}
            </Avatar>
          </Box>
        </Box>

        {/* Content */}
        <Box sx={{ px: { xs: 2, md: 4 }, py: 4, maxWidth: 1140, mx: 'auto', width: '100%' }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
