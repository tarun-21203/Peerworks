import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  List,
  ListItem,
  ListItemButton,
  Typography,
} from '@mui/material';
import Layout from '../components/Layout';
import { apiErrorMessage } from '../lib/api';
import { notificationService } from '../services/notificationService';
import type { NotificationItem } from '../types';
import { formatRelativeTime } from '../utils/formatters';

const cardSx = { border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' };

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  p: 0,
  m: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;

/** AC3: where a notification leads; relatedId is the posting it is about. */
function linkFor({ type, relatedId }: NotificationItem): string | null {
  switch (type) {
    case 'APPLICATION_ACCEPTED':
    case 'APPLICATION_NOT_SELECTED':
      return '/my-applications';
    case 'NEW_APPLICATION':
      return relatedId != null ? `/my-postings/${relatedId}/applicants` : '/my-postings';
    case 'NEW_MESSAGE':
      return relatedId != null ? `/applications/${relatedId}/messages` : '/messages';
    // US-32/US-34/US-36/US-38/US-42/US-47: booking, milestone, completion, cancellation and dispute
    // notifications are about the application's project.
    case 'BOOKING_PROPOSED':
    case 'BOOKING_DECLINED':
    case 'MILESTONE_DONE':
    case 'MILESTONE_CONFIRMED':
    case 'MILESTONE_SENT_BACK':
    case 'CANCELLATION_REQUESTED':
    case 'CANCELLATION_DECLINED':
    case 'PROJECT_CANCELLED':
    case 'DISPUTE_RAISED':
    case 'DISPUTE_RESPONDED':
    case 'DISPUTE_RESOLVED':
    case 'PROJECT_COMPLETED':
      return relatedId != null ? `/applications/${relatedId}/project` : null;
    default:
      return relatedId != null ? `/postings/${relatedId}` : null;
  }
}

/** US-24: the student's notifications, newest first, with unread ones marked. */
export default function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    notificationService
      .getNotifications()
      .then((data) => {
        if (active) setNotifications(data);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(apiErrorMessage(requestError, 'Could not load your notifications. Please try again.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const retry = () => {
    setError('');
    setLoading(true);
    setReloadKey((current) => current + 1);
  };

  const open = async (notification: NotificationItem) => {
    if (!notification.isRead) {
      setNotifications((current) =>
        current.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n)),
      );
      await notificationService.markAsRead(notification.id).catch(() => {
        // Still open the item; it simply stays unread on the server.
      });
    }
    const link = linkFor(notification);
    if (link) navigate(link);
  };

  const markAllAsRead = async () => {
    setActionError('');
    try {
      await notificationService.markAllAsRead();
      setNotifications((current) => current.map((n) => ({ ...n, isRead: true })));
    } catch (requestError: unknown) {
      setActionError(apiErrorMessage(requestError, 'Could not mark your notifications as read.'));
    }
  };

  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <Layout>
      <Box sx={{ maxWidth: 960 }}>
        <Box
          sx={{
            mb: 3.5,
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'flex-end' },
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
              Notifications
            </Typography>
            <Typography sx={{ color: '#6B7280' }}>
              Recent updates regarding applications and project postings.
            </Typography>
          </Box>
          {!loading && !error && hasUnread && (
            <Button
              onClick={markAllAsRead}
              sx={{ color: '#1B4D3E', fontWeight: 600, textTransform: 'none', flexShrink: 0 }}
            >
              Mark all as read
            </Button>
          )}
        </Box>

        {actionError && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError('')}>
            {actionError}
          </Alert>
        )}

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}

        {!loading && error && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={retry}>
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {!loading && !error && notifications.length === 0 && (
          <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ fontWeight: 700, color: '#111827', mb: 1 }}>No notifications yet</Typography>
              <Typography sx={{ color: '#6B7280' }}>
                Updates about your postings and applications will appear here.
              </Typography>
            </CardContent>
          </Card>
        )}

        {!loading && !error && notifications.length > 0 && (
          <Card elevation={0} sx={cardSx}>
            <List aria-label="Notifications" disablePadding>
              {notifications.map((notification, index) => (
                <ListItem
                  key={notification.id}
                  disablePadding
                  divider={index < notifications.length - 1}
                  sx={{ borderColor: '#F3F4F6' }}
                >
                  <NotificationRow notification={notification} onOpen={() => open(notification)} />
                </ListItem>
              ))}
            </List>
          </Card>
        )}
      </Box>
    </Layout>
  );
}

function NotificationRow({ notification, onOpen }: { notification: NotificationItem; onOpen: () => void }) {
  const unread = !notification.isRead;

  return (
    <ListItemButton
      onClick={onOpen}
      sx={{
        alignItems: 'flex-start',
        gap: 1.75,
        px: { xs: 2.5, md: 3 },
        py: 2,
        backgroundColor: unread ? '#F3F8F5' : 'transparent',
        '&:hover': { backgroundColor: unread ? '#E7EFEA' : '#F9FAFB' },
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 10,
          height: 10,
          mt: 0.75,
          borderRadius: '50%',
          flexShrink: 0,
          backgroundColor: unread ? '#1B4D3E' : 'transparent',
        }}
      />
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ color: '#111827', fontWeight: unread ? 700 : 500, overflowWrap: 'anywhere' }}>
          {notification.message}
        </Typography>
        <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', mt: 0.5 }}>
          {formatRelativeTime(notification.createdAt)}
        </Typography>
      </Box>
      {unread && <Typography sx={visuallyHidden}>Unread</Typography>}
    </ListItemButton>
  );
}
