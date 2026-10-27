import { useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import axios from 'axios';
import { Alert, Box, Button, Card, CardContent, CircularProgress, TextField, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBackRounded';
import Layout from '../components/Layout';
import { apiErrorMessage } from '../lib/api';
import { messageService } from '../services/messageService';
import type { Conversation, ConversationMessage } from '../types';
import { formatRelativeTime } from '../utils/formatters';

/**
 * US-29 Message About an Application: the poster and the applicant talk about one application.
 * Messages are shown oldest first; once the application is declined or the posting went to
 * someone else, the earlier messages stay readable but the send box is replaced by the reason.
 */
const MAX_LENGTH = 2000;

const cardSx = { border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' };

export default function ConversationPage() {
  const { applicationId = '' } = useParams<{ applicationId: string }>();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    messageService
      .getConversation(applicationId)
      .then((data) => {
        if (active) setConversation(data);
      })
      .catch((err) => {
        if (active) setError(apiErrorMessage(err, 'Could not load this conversation. Please try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applicationId]);

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) {
      setFieldError('Message is required');
      return;
    }
    setSending(true);
    setFieldError('');
    setSendError('');
    try {
      const sent = await messageService.sendMessage(applicationId, body);
      setConversation((prev) => (prev ? { ...prev, messages: [...prev.messages, sent] } : prev));
      setDraft('');
    } catch (err) {
      const bodyError = axios.isAxiosError(err) ? err.response?.data?.fieldErrors?.body : undefined;
      if (typeof bodyError === 'string') {
        setFieldError(bodyError);
      } else {
        setSendError(apiErrorMessage(err, 'Could not send your message. Please try again.'));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Layout>
      <Box sx={{ maxWidth: 760 }}>
        {conversation && (
          <Button
            component={RouterLink}
            to={`/postings/${conversation.postingId}`}
            startIcon={<ArrowBackIcon />}
            sx={{ color: '#1B4D3E', textTransform: 'none', fontWeight: 600, mb: 2, px: 0 }}
          >
            Back to posting
          </Button>
        )}

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}

        {!loading && error && <Alert severity="error">{error}</Alert>}

        {!loading && conversation && (
          <>
            <Typography variant="h4" component="h1" sx={{ fontWeight: 800, color: '#111827', mb: 0.5 }}>
              {conversation.postingTitle}
            </Typography>
            <Typography sx={{ color: '#374151', mb: 3 }}>
              Conversation with {conversation.otherPersonName}
            </Typography>

            <Card elevation={0} sx={cardSx}>
              <CardContent sx={{ p: { xs: 2.5, md: 3 }, '&:last-child': { pb: { xs: 2.5, md: 3 } } }}>
                {conversation.messages.length === 0 ? (
                  <Typography sx={{ color: '#6B7280', textAlign: 'center', py: 3 }}>
                    No messages yet. Say hello to start the conversation.
                  </Typography>
                ) : (
                  <Box
                    component="ul"
                    aria-label="Messages"
                    sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}
                  >
                    {conversation.messages.map((message) => (
                      <MessageBubble key={message.id} message={message} />
                    ))}
                  </Box>
                )}
              </CardContent>
            </Card>

            {conversation.canSend ? (
              <Box component="form" onSubmit={handleSend} noValidate sx={{ mt: 2.5 }}>
                {sendError && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {sendError}
                  </Alert>
                )}
                <TextField
                  label="Write a message"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (fieldError) setFieldError('');
                  }}
                  error={Boolean(fieldError)}
                  helperText={fieldError || `${draft.length} / ${MAX_LENGTH}`}
                  multiline
                  minRows={2}
                  fullWidth
                />
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1.5 }}>
                  <Button type="submit" variant="contained" disableElevation disabled={sending} sx={primaryButtonSx}>
                    {sending ? 'Sending…' : 'Send'}
                  </Button>
                </Box>
              </Box>
            ) : (
              <Alert severity="info" sx={{ mt: 2.5, borderRadius: '12px' }}>
                {conversation.readOnlyReason} You can still read the earlier messages, but no new ones can be
                sent.
              </Alert>
            )}
          </>
        )}
      </Box>
    </Layout>
  );
}

function MessageBubble({ message }: { message: ConversationMessage }) {
  return (
    <Box component="li" sx={{ display: 'flex', justifyContent: message.mine ? 'flex-end' : 'flex-start' }}>
      <Box
        sx={{
          maxWidth: '80%',
          px: 2,
          py: 1.25,
          borderRadius: '12px',
          backgroundColor: message.mine ? '#1B4D3E' : '#F3F4F6',
          color: message.mine ? '#FFFFFF' : '#111827',
        }}
      >
        <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, opacity: 0.8, mb: 0.25 }}>
          {message.mine ? 'You' : message.senderName} · {formatRelativeTime(message.sentAt)}
        </Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.body}</Typography>
      </Box>
    </Box>
  );
}

const primaryButtonSx = {
  borderRadius: '8px',
  textTransform: 'none',
  fontWeight: 600,
  backgroundColor: '#1B4D3E',
  '&:hover': { backgroundColor: '#163F33' },
};
