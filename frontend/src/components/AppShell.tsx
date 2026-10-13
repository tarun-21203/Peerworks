import { ReactNode } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Box,
  Button,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import {
  Home as HomeIcon,
  AddCircleOutline as CreateIcon,
  Assignment as ApplicationsIcon,
  WorkOutline as PostingsIcon,
  Person as ProfileIcon,
  Notifications as NotificationsIcon,
  Logout as LogoutIcon,
} from '@mui/icons-material';
import { useAuth } from '../auth/AuthContext';

/** Authenticated app shell from the Figma: white sidebar + pale content area. */
const NAV = [
  { label: 'Home', path: '/', icon: <HomeIcon /> },
  { label: 'Create posting', path: '/create-posting', icon: <CreateIcon /> },
  { label: 'My applications', path: '/applications', icon: <ApplicationsIcon /> },
  { label: 'My postings', path: '/postings', icon: <PostingsIcon /> },
  { label: 'Profile', path: '/profile', icon: <ProfileIcon /> },
  { label: 'Notifications', path: '/notifications', icon: <NotificationsIcon />, badge: 2 },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  async function onLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Sidebar */}
      <Box
        sx={{
          width: 250,
          flexShrink: 0,
          bgcolor: 'background.paper',
          borderRight: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          flexDirection: 'column',
          position: 'sticky',
          top: 0,
          height: '100vh',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, py: 2.5 }}>
          <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36 }}>P</Avatar>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            PeerWork
          </Typography>
        </Box>

        <List sx={{ px: 1.5, flexGrow: 1 }}>
          {NAV.map((item) => {
            const active = location.pathname === item.path;
            return (
              <ListItemButton
                key={item.path}
                component={RouterLink}
                to={item.path}
                selected={active}
                sx={{
                  borderRadius: 2,
                  mb: 0.5,
                  ...(active && {
                    bgcolor: 'secondary.main',
                    color: 'primary.main',
                    '&:hover': { bgcolor: 'secondary.main' },
                  }),
                }}
              >
                <ListItemIcon sx={{ minWidth: 36, color: active ? 'primary.main' : 'inherit' }}>
                  {item.badge ? (
                    <Badge
                      color="warning"
                      variant="dot"
                      overlap="circular"
                      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                    >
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

        <Box sx={{ px: 1.5, pb: 2 }}>
          <ListItemButton onClick={onLogout} sx={{ borderRadius: 2 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <LogoutIcon />
            </ListItemIcon>
            <ListItemText primary="Log out" />
          </ListItemButton>
          {user && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, mt: 1 }}>
              <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                {user.name.charAt(0)}
              </Avatar>
              <Typography variant="body2" noWrap>
                {user.name}
              </Typography>
            </Box>
          )}
        </Box>
      </Box>

      {/* Main content */}
      <Box sx={{ flexGrow: 1, px: { xs: 2, md: 5 }, py: 4, maxWidth: 1200, mx: 'auto', width: '100%' }}>
        {children}
      </Box>
    </Box>
  );
}
