import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConversationPage from './ConversationPage';
import { messageService } from '../services/messageService';
import type { Conversation, ConversationMessage } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/messageService', () => ({
  messageService: {
    getConversation: vi.fn(),
    sendMessage: vi.fn(),
  },
}));

const service = vi.mocked(messageService);

function message(overrides: Partial<ConversationMessage>): ConversationMessage {
  return {
    id: 1,
    senderId: 2,
    senderName: 'Priya Nair',
    body: 'Hi Sarah, are evenings okay for you?',
    mine: false,
    sentAt: new Date().toISOString(),
    ...overrides,
  };
}

function conversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    applicationId: 7,
    postingId: 3,
    postingTitle: 'Tutor for CSCI 2110',
    otherPersonName: 'Priya Nair',
    canSend: true,
    readOnlyReason: null,
    messages: [],
    ...overrides,
  };
}

function apiError(status: number, data: object) {
  return new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  });
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/applications/7/messages']}>
      <Routes>
        <Route path="/applications/:applicationId/messages" element={<ConversationPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function listedMessages() {
  return within(await screen.findByRole('list', { name: 'Messages' })).getAllByRole('listitem');
}

describe('ConversationPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // AC1: both people see the posting, who they are talking to and the messages, oldest first.
  it('shows the conversation with the other person, oldest message first', async () => {
    service.getConversation.mockResolvedValue(
      conversation({
        messages: [
          message({ id: 1, body: 'Hi Sarah, are evenings okay for you?' }),
          message({ id: 2, senderName: 'Sarah Chen', body: 'Evenings work.', mine: true }),
        ],
      }),
    );

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Tutor for CSCI 2110' })).toBeInTheDocument();
    expect(screen.getByText('Conversation with Priya Nair')).toBeInTheDocument();
    const items = await listedMessages();
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Hi Sarah, are evenings okay for you?');
    expect(items[0]).toHaveTextContent('Priya Nair');
    expect(items[1]).toHaveTextContent('Evenings work.');
    expect(items[1]).toHaveTextContent('You');
    expect(service.getConversation).toHaveBeenCalledWith('7');
  });

  it('invites the first message when nobody has written yet', async () => {
    service.getConversation.mockResolvedValue(conversation());

    renderPage();

    expect(await screen.findByText('No messages yet. Say hello to start the conversation.')).toBeInTheDocument();
  });

  // AC1: sending adds the message to the conversation and clears the box.
  it('sends a message and shows it straight away', async () => {
    service.getConversation.mockResolvedValue(conversation());
    service.sendMessage.mockResolvedValue(
      message({ id: 5, senderName: 'Sarah Chen', body: 'Does Monday work?', mine: true }),
    );
    const user = userEvent.setup();

    renderPage();

    const box = await screen.findByRole('textbox', { name: 'Write a message' });
    await user.type(box, '  Does Monday work?  ');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(service.sendMessage).toHaveBeenCalledWith('7', 'Does Monday work?');
    const items = await listedMessages();
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('Does Monday work?');
    expect(box).toHaveValue('');
  });

  it('asks for a message before sending an empty one', async () => {
    service.getConversation.mockResolvedValue(conversation());
    const user = userEvent.setup();

    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Send' }));

    expect(screen.getByText('Message is required')).toBeInTheDocument();
    expect(service.sendMessage).not.toHaveBeenCalled();
  });

  it('shows the field error the server returns', async () => {
    service.getConversation.mockResolvedValue(conversation());
    service.sendMessage.mockRejectedValue(
      apiError(400, { message: 'body: too long', fieldErrors: { body: 'Message must be 2000 characters or fewer' } }),
    );
    const user = userEvent.setup();

    renderPage();

    await user.type(await screen.findByRole('textbox', { name: 'Write a message' }), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Message must be 2000 characters or fewer')).toBeInTheDocument();
  });

  // AC3: a read-only conversation keeps its messages but has no way to send.
  it('keeps earlier messages readable but hides the send box once read-only', async () => {
    service.getConversation.mockResolvedValue(
      conversation({
        canSend: false,
        readOnlyReason: 'This application was declined.',
        messages: [message({ id: 1 })],
      }),
    );

    renderPage();

    expect(await screen.findByText(/This application was declined\./)).toBeInTheDocument();
    expect(await listedMessages()).toHaveLength(1);
    expect(screen.queryByRole('textbox', { name: 'Write a message' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument();
  });

  // AC2: someone outside the conversation sees why they cannot open it.
  it('explains when the conversation cannot be opened', async () => {
    service.getConversation.mockRejectedValue(
      apiError(403, { message: 'Only the poster and the applicant can see this conversation.' }),
    );

    renderPage();

    expect(
      await screen.findByText('Only the poster and the applicant can see this conversation.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument();
  });
});
