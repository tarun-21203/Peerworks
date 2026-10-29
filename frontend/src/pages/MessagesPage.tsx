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
import { messageService } from '../services/messageService';
import type { ConversationSummary } from '../types';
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

/** US-30: all my conversations, newest message first, with unread ones marked. */
export default function MessagesPage() {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    messageService
      .getConversations()
      .then((data) => {
        if (active) setConversations(data);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(apiErrorMessage(requestError, 'Could not load your conversations. Please try again.'));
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

  return (
    <Layout>
      <Box sx={{ maxWidth: 960 }}>
        <Box sx={{ mb: 3.5 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
            Messages
          </Typography>
          <Typography sx={{ color: '#6B7280' }}>
            Your conversations with posters and applicants.
          </Typography>
        </Box>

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

        {!loading && !error && conversations.length === 0 && (
          <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ fontWeight: 700, color: '#111827', mb: 1 }}>No conversations yet</Typography>
              <Typography sx={{ color: '#6B7280' }}>
                Message a poster about your application, or an applicant from Applicant Review.
              </Typography>
            </CardContent>
          </Card>
        )}

        {!loading && !error && conversations.length > 0 && (
          <Card elevation={0} sx={cardSx}>
            <List aria-label="Conversations" disablePadding>
              {conversations.map((conversation, index) => (
                <ListItem
                  key={conversation.applicationId}
                  disablePadding
                  divider={index < conversations.length - 1}
                  sx={{ borderColor: '#F3F4F6' }}
                >
                  <ConversationRow
                    conversation={conversation}
                    onOpen={() => navigate(`/applications/${conversation.applicationId}/messages`)}
                  />
                </ListItem>
              ))}
            </List>
          </Card>
        )}
      </Box>
    </Layout>
  );
}

function ConversationRow({ conversation, onOpen }: { conversation: ConversationSummary; onOpen: () => void }) {
  const { unread } = conversation;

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
      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
          <Typography sx={{ color: '#111827', fontWeight: unread ? 700 : 600, overflowWrap: 'anywhere' }}>
            {conversation.postingTitle}
          </Typography>
          <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', flexShrink: 0 }}>
            {formatRelativeTime(conversation.lastMessageAt)}
          </Typography>
        </Box>
        <Typography sx={{ color: '#4B5563', fontSize: '0.9rem', mt: 0.25 }}>
          {conversation.otherPersonName}
        </Typography>
        <Typography
          sx={{
            color: unread ? '#111827' : '#6B7280',
            fontWeight: unread ? 600 : 400,
            fontSize: '0.9rem',
            mt: 0.5,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {conversation.lastMessage}
        </Typography>
      </Box>
      {unread && <Typography sx={visuallyHidden}>Unread</Typography>}
    </ListItemButton>
  );
}
