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
import { notifications as seed } from '../lib/demoData';

/** Notifications — per Figma (10). Demo data until the notifications backend exists. */
export default function NotificationsPage() {
  const [tab, setTab] = useState('all');
  const [items, setItems] = useState(seed);

  const unreadCount = items.filter((n) => n.unread).length;
  const shown = items.filter((n) => tab === 'all' || n.unread);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h4" gutterBottom>
          Notifications
        </Typography>
        <Button variant="text" onClick={() => setItems(items.map((n) => ({ ...n, unread: false })))}>
          Mark all as read
        </Button>
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label={`All (${items.length})`} value="all" />
        <Tab label={`Unread (${unreadCount})`} value="unread" />
      </Tabs>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {shown.map((n) => (
          <Card
            key={n.id}
            sx={
              n.unread
                ? { bgcolor: '#FFFBEB', borderLeft: '4px solid #F59E0B' }
                : undefined
            }
          >
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                <Avatar sx={{ bgcolor: 'secondary.main', width: 44, height: 44 }}>{n.icon}</Avatar>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {n.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {n.detail}
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {n.time}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        ))}
        {shown.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            Nothing here.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
