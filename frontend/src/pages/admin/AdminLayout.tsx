import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/DashboardRounded';
import HomeIcon from '@mui/icons-material/HomeRounded';
import LogoutIcon from '@mui/icons-material/LogoutRounded';
import PeopleIcon from '@mui/icons-material/PeopleRounded';
import WorkIcon from '@mui/icons-material/WorkRounded';
import Logo from '../../components/Logo';
import { useAuth } from '../../auth/AuthContext';

/**
 * Shell for the admin area (US-25). Users (US-26) and Posts (US-27) sit next
 * to the Dashboard; the overview (US-28) joins as its story lands.
 */
export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const isDashboard = location.pathname === '/admin';
  const isUsers = location.pathname.startsWith('/admin/users');
  const isPosts = location.pathname.startsWith('/admin/posts');

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', backgroundColor: '#F9FAFB' }}>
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
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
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
            <ListItemButton
              onClick={() => navigate('/admin')}
              sx={{
                py: 1.1,
                px: 1.75,
                borderRadius: 2,
                backgroundColor: isDashboard ? '#E7EFEA' : 'transparent',
                color: isDashboard ? '#1B4D3E' : '#374151',
                '&:hover': { backgroundColor: isDashboard ? '#E7EFEA' : '#F9FAFB' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36, color: isDashboard ? '#1B4D3E' : '#4B5563' }}>
                <DashboardIcon sx={{ fontSize: 22 }} />
              </ListItemIcon>
              <ListItemText
                primary={
                  <Typography
                    sx={{ fontSize: '0.925rem', fontWeight: isDashboard ? 600 : 500, letterSpacing: '-0.01em' }}
                  >
                    Dashboard
                  </Typography>
                }
              />
            </ListItemButton>
            <ListItemButton
              onClick={() => navigate('/admin/users')}
              sx={{
                py: 1.1,
                px: 1.75,
                borderRadius: 2,
                backgroundColor: isUsers ? '#E7EFEA' : 'transparent',
                color: isUsers ? '#1B4D3E' : '#374151',
                '&:hover': { backgroundColor: isUsers ? '#E7EFEA' : '#F9FAFB' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36, color: isUsers ? '#1B4D3E' : '#4B5563' }}>
                <PeopleIcon sx={{ fontSize: 22 }} />
              </ListItemIcon>
              <ListItemText
                primary={
                  <Typography
                    sx={{ fontSize: '0.925rem', fontWeight: isUsers ? 600 : 500, letterSpacing: '-0.01em' }}
                  >
                    Users
                  </Typography>
                }
              />
            </ListItemButton>
            <ListItemButton
              onClick={() => navigate('/admin/posts')}
              sx={{
                py: 1.1,
                px: 1.75,
                borderRadius: 2,
                backgroundColor: isPosts ? '#E7EFEA' : 'transparent',
                color: isPosts ? '#1B4D3E' : '#374151',
                '&:hover': { backgroundColor: isPosts ? '#E7EFEA' : '#F9FAFB' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36, color: isPosts ? '#1B4D3E' : '#4B5563' }}>
                <WorkIcon sx={{ fontSize: 22 }} />
              </ListItemIcon>
              <ListItemText
                primary={
                  <Typography
                    sx={{ fontSize: '0.925rem', fontWeight: isPosts ? 600 : 500, letterSpacing: '-0.01em' }}
                  >
                    Posts
                  </Typography>
                }
              />
            </ListItemButton>
          </List>
        </Box>

        <Box sx={{ pt: 2, borderTop: '1px solid #F3F4F6', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <ListItemButton
            onClick={() => navigate('/postings')}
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
