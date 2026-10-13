import { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { NotificationsOff as EmptyIcon } from '@mui/icons-material';
import { notifications as seed } from '../lib/demoData';

/** Notifications. Demo data until the notifications backend exists. */
export default function NotificationsPage() {
  const [tab, setTab] = useState('all');
  const [items, setItems] = useState(seed);

  const unreadCount = items.filter((n) => n.unread).length;
  const shown = items.filter((n) => tab === 'all' || n.unread);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 3.5 }}>
        <Box>
          <Typography variant="h3" gutterBottom>
            Notifications
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {unreadCount === 0 ? 'All caught up.' : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}.`}
          </Typography>
        </Box>
        {unreadCount > 0 && (
          <Button variant="text" onClick={() => setItems(items.map((n) => ({ ...n, unread: false })))}>
            Mark all as read
          </Button>
        )}
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Tab label={`All (${items.length})`} value="all" />
        <Tab label={`Unread (${unreadCount})`} value="unread" />
      </Tabs>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {shown.map((n) => (
          <Card
            key={n.id}
            sx={
              n.unread
                ? { bgcolor: '#FFFBEB', borderColor: '#FDE68A' }
                : undefined
            }
          >
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <Avatar sx={{ bgcolor: 'secondary.main', width: 46, height: 46, fontSize: 20, borderRadius: 3, flexShrink: 0 }}>
                  {n.icon}
                </Avatar>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="subtitle1" sx={{ lineHeight: 1.3 }}>
                      {n.title}
                    </Typography>
                    {n.unread && (
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'warning.main', flexShrink: 0 }} />
                    )}
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                    {n.detail}
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, pt: 0.5 }}>
                  {n.time}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        ))}
        {shown.length === 0 && (
          <Card>
            <CardContent sx={{ p: 6, textAlign: 'center' }}>
              <Avatar sx={{ bgcolor: 'secondary.main', color: 'primary.main', width: 56, height: 56, mx: 'auto', mb: 2 }}>
                <EmptyIcon />
              </Avatar>
              <Typography variant="h6" gutterBottom>
                Nothing here
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {tab === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
              </Typography>
            </CardContent>
          </Card>
        )}
      </Box>
    </Box>
  );
}
