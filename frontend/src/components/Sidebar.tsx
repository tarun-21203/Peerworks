import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import HomeIcon from '@mui/icons-material/HomeRounded';
import AddIcon from '@mui/icons-material/AddRounded';
import AssignmentIcon from '@mui/icons-material/AssignmentOutlined';
import WorkOutlineIcon from '@mui/icons-material/WorkOutlineRounded';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlineRounded';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNoneRounded';
import LogoutIcon from '@mui/icons-material/LogoutRounded';
import LockIcon from '@mui/icons-material/LockOutlined';
import Logo from './Logo';
import { useAuth } from '../auth/AuthContext';
import { notificationService } from '../services/notificationService';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  activeIcon: React.ReactNode;
  badge?: number;
  /** Needs an active profile (US-04 AC3). */
  requiresProfile?: boolean;
}

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const profileLocked = !user?.profileComplete;
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    if (profileLocked) return;
    let mounted = true;
    notificationService
      .getUnreadCount()
      .then((count) => {
        if (mounted) setUnreadCount(count);
      })
      .catch(() => {
        // Keep the badge hidden when the count cannot be loaded.
      });

    return () => {
      mounted = false;
    };
  }, [profileLocked]);

  const navItems: NavItem[] = [
    {
      label: 'Home',
      requiresProfile: true,
      path: '/postings',
      icon: <HomeIcon sx={{ fontSize: 22 }} />,
      activeIcon: <HomeIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'Create posting',
      requiresProfile: true,
      path: '/create-posting',
      icon: <AddIcon sx={{ fontSize: 22 }} />,
      activeIcon: <AddIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'My applications',
      requiresProfile: true,
      path: '/my-applications',
      icon: <AssignmentIcon sx={{ fontSize: 22 }} />,
      activeIcon: <AssignmentIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'My postings',
      requiresProfile: true,
      path: '/my-postings',
      icon: <WorkOutlineIcon sx={{ fontSize: 22 }} />,
      activeIcon: <WorkOutlineIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'Profile',
      path: '/profile',
      icon: <PersonOutlineIcon sx={{ fontSize: 22 }} />,
      activeIcon: <PersonOutlineIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'Notifications',
      requiresProfile: true,
      path: '/notifications',
      icon: <NotificationsNoneIcon sx={{ fontSize: 22 }} />,
      activeIcon: <NotificationsNoneIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
      badge: unreadCount,
    },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <Box
      component="nav"
      aria-label="Sidebar navigation"
      sx={{
        width: 250,
        flexShrink: 0,
        backgroundColor: '#FFFFFF',
        borderRight: '1px solid #E5E7EB',
        height: '100vh',
        position: 'sticky',
        top: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        py: 3.5,
        px: 2,
        boxSizing: 'border-box',
      }}
    >
      <Box>
        <Box sx={{ px: 1.5, pb: 4 }}>
          <Logo />
        </Box>

        <List sx={{ p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {navItems.map((item) => {
            const locked = profileLocked && item.requiresProfile;
            const isActive =
              item.path === '/postings'
                ? location.pathname.startsWith('/postings')
                : location.pathname.startsWith(item.path);

            return (
              <ListItemButton
                key={item.label}
                onClick={() => navigate(item.path)}
                disabled={locked}
                sx={{
                  py: 1.1,
                  px: 1.75,
                  borderRadius: 2,
                  backgroundColor: isActive ? '#E7EFEA' : 'transparent',
                  color: isActive ? '#1B4D3E' : '#374151',
                  '&:hover': {
                    backgroundColor: isActive ? '#E7EFEA' : '#F9FAFB',
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 36,
                    color: isActive ? '#1B4D3E' : '#4B5563',
                  }}
                >
                  {isActive ? item.activeIcon : item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Typography
                      sx={{
                        fontSize: '0.925rem',
                        fontWeight: isActive ? 600 : 500,
                        letterSpacing: '-0.01em',
                      }}
                    >
                      {item.label}
                    </Typography>
                  }
                />
                {locked && <LockIcon sx={{ fontSize: 16, color: '#9CA3AF' }} titleAccess="Complete your profile to unlock" />}
                {!locked && item.badge !== undefined && item.badge > 0 && (
                  <Box
                    sx={{
                      backgroundColor: '#EAB308',
                      color: '#FFFFFF',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {item.badge}
                  </Box>
                )}
              </ListItemButton>
            );
          })}
        </List>

        {profileLocked && (
          <Box sx={{ mt: 3, p: 2, borderRadius: 2, backgroundColor: '#F3F7F5', border: '1px solid #E7EFEA' }}>
            <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, color: '#1B4D3E', mb: 0.5 }}>
              Finish your profile
            </Typography>
            <Typography sx={{ fontSize: '0.8rem', color: '#4B5563', mb: 1.5 }}>
              Add your department and at least one interest to browse, post and apply.
            </Typography>
            <Button size="small" variant="contained" fullWidth onClick={() => navigate('/profile/edit')}>
              Complete profile
            </Button>
          </Box>
        )}
      </Box>

      {/* Bottom Log out */}
      <Box sx={{ pt: 2, borderTop: '1px solid #F3F4F6' }}>
        <ListItemButton
          onClick={handleLogout}
          sx={{
            py: 1.1,
            px: 1.75,
            borderRadius: 2,
            color: '#374151',
            '&:hover': {
              backgroundColor: '#F9FAFB',
              color: '#111827',
            },
          }}
        >
          <ListItemIcon sx={{ minWidth: 36, color: '#4B5563' }}>
            <LogoutIcon sx={{ fontSize: 20 }} />
          </ListItemIcon>
          <ListItemText
            primary={
              <Typography
                sx={{
                  fontSize: '0.925rem',
                  fontWeight: 500,
                  letterSpacing: '-0.01em',
                }}
              >
                Log out
              </Typography>
            }
          />
        </ListItemButton>
      </Box>
    </Box>
  );
}
