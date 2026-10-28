import { useState } from 'react';
import { Box, Drawer, IconButton, useMediaQuery, useTheme } from '@mui/material';
import MenuIcon from '@mui/icons-material/MenuRounded';
import Sidebar, { SidebarContent } from './Sidebar';
import Logo from './Logo';

interface LayoutProps {
  children: React.ReactNode;
}

/**
 * Student shell. Desktop keeps the fixed sidebar; on small screens the
 * sidebar becomes a slide-over drawer opened from a top bar, so the page
 * content gets the full phone width.
 */
export default function Layout({ children }: LayoutProps) {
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
          </Box>
          <Drawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{ '& .MuiDrawer-paper': { width: 250 } }}
          >
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </Drawer>
        </>
      ) : (
        <Sidebar />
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
        {children}
      </Box>
    </Box>
  );
}
