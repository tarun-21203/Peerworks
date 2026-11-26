import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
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
import TaskAltIcon from '@mui/icons-material/TaskAltRounded';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlineRounded';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNoneRounded';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import LogoutIcon from '@mui/icons-material/LogoutRounded';
import Logo from './Logo';
import { useAuth } from '../auth/AuthContext';
import { NOTIFICATIONS_READ_EVENT, notificationService } from '../services/notificationService';

/** US-21 AC2: new notifications (e.g. a matching posting) show up within 30 seconds. */
const UNREAD_REFRESH_MS = 30_000;

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  activeIcon: React.ReactNode;
  badge?: number;
}

/**
 * The nav itself, shared by the desktop sidebar and the mobile drawer
 * (Layout renders the drawer on small screens). onNavigate fires after
 * any navigation so the drawer can close itself.
 */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      // A hidden tab skips the check and catches up as soon as it is visible again.
      if (document.visibilityState === 'hidden') return;
      notificationService
        .getUnreadCount()
        .then((count) => {
          if (mounted) setUnreadCount(count);
        })
        .catch(() => {
          // Keep the last known count (hidden at first) when it cannot be loaded.
        });
    };

    refresh();
    const timer = window.setInterval(refresh, UNREAD_REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener(NOTIFICATIONS_READ_EVENT, refresh);

    return () => {
      mounted = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener(NOTIFICATIONS_READ_EVENT, refresh);
    };
  }, []);

  const navItems: NavItem[] = [
    {
      label: 'Home',
      path: '/postings',
      icon: <HomeIcon sx={{ fontSize: 22 }} />,
      activeIcon: <HomeIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'Create posting',
      path: '/create-posting',
      icon: <AddIcon sx={{ fontSize: 22 }} />,
      activeIcon: <AddIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'My applications',
      path: '/my-applications',
      icon: <AssignmentIcon sx={{ fontSize: 22 }} />,
      activeIcon: <AssignmentIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'My postings',
      path: '/my-postings',
      icon: <WorkOutlineIcon sx={{ fontSize: 22 }} />,
      activeIcon: <WorkOutlineIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    // US-37: every project with a confirmed booking, as poster or applicant
    {
      label: 'My projects',
      path: '/my-projects',
      icon: <TaskAltIcon sx={{ fontSize: 22 }} />,
      activeIcon: <TaskAltIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'Profile',
      path: '/profile',
      icon: <PersonOutlineIcon sx={{ fontSize: 22 }} />,
      activeIcon: <PersonOutlineIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    // US-30: conversations with posters and applicants
    {
      label: 'Messages',
      path: '/messages',
      icon: <ChatBubbleOutlineIcon sx={{ fontSize: 22 }} />,
      activeIcon: <ChatBubbleOutlineIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
    },
    {
      label: 'Notifications',
      path: '/notifications',
      icon: <NotificationsNoneIcon sx={{ fontSize: 22 }} />,
      activeIcon: <NotificationsNoneIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
      badge: unreadCount,
    },
    // US-25: administrators also get the admin area; students never see this.
    ...(user?.role === 'ADMIN'
      ? [
          {
            label: 'Admin panel',
            path: '/admin',
            icon: <AdminPanelSettingsIcon sx={{ fontSize: 22 }} />,
            activeIcon: <AdminPanelSettingsIcon sx={{ fontSize: 22, color: '#1B4D3E' }} />,
          },
        ]
      : []),
  ];

  const go = (path: string) => {
    navigate(path);
    onNavigate?.();
  };

  const handleLogout = async () => {
    await logout();
    onNavigate?.();
    navigate('/login', { replace: true });
  };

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
        <Box sx={{ px: 1.5, pb: 4 }}>
          <Logo />
        </Box>

        <List sx={{ p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {navItems.map((item) => {
            const isActive =
              item.path === '/postings'
                ? location.pathname.startsWith('/postings')
                : location.pathname.startsWith(item.path);

            return (
              <ListItemButton
                key={item.label}
                onClick={() => go(item.path)}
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
                {item.badge !== undefined && item.badge > 0 && (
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

/** Desktop shell: fixed 250px sidebar. Mobile uses a drawer (see Layout). */
export default function Sidebar() {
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
      }}
    >
      <SidebarContent />
    </Box>
  );
}
