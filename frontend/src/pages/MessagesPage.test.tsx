import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MessagesPage from './MessagesPage';
import { messageService } from '../services/messageService';
import type { ConversationSummary } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/messageService', () => ({
  messageService: {
    getConversations: vi.fn(),
    getConversation: vi.fn(),
    sendMessage: vi.fn(),
  },
}));

const service = vi.mocked(messageService);

function conversation(overrides: Partial<ConversationSummary>): ConversationSummary {
  return {
    applicationId: 7,
    postingId: 3,
    postingTitle: 'Tutor for CSCI 2110',
    otherPersonName: 'Sarah Chen',
    lastMessage: 'Are evenings okay for you?',
    lastMessageAt: new Date().toISOString(),
    unread: false,
    ...overrides,
  };
}

/** Shows where a click on a conversation took the student. */
function CurrentPath() {
  return <p>Now at {useLocation().pathname}</p>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/messages']}>
      <Routes>
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="*" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function listedConversations() {
  return within(await screen.findByRole('list', { name: 'Conversations' })).getAllByRole('listitem');
}

describe('MessagesPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // US-30 AC1: posting title, the other person and the latest message, newest first.
  it('lists my conversations newest first', async () => {
    service.getConversations.mockResolvedValue([
      conversation({
        applicationId: 9,
        postingTitle: 'Poster design for DalHacks',
        otherPersonName: 'John Doe',
        lastMessage: 'Can you share a portfolio?',
      }),
      conversation({ applicationId: 7 }),
    ]);

    renderPage();

    const [first, second] = await listedConversations();
    expect(first).toHaveTextContent('Poster design for DalHacks');
    expect(first).toHaveTextContent('John Doe');
    expect(first).toHaveTextContent('Can you share a portfolio?');
    expect(second).toHaveTextContent('Tutor for CSCI 2110');
    expect(second).toHaveTextContent('Sarah Chen');
    expect(second).toHaveTextContent('Are evenings okay for you?');
  });

  // US-30 AC2: unread conversations are marked, read ones are not.
  it('marks which conversations are unread', async () => {
    service.getConversations.mockResolvedValue([
      conversation({ applicationId: 9, unread: true }),
      conversation({ applicationId: 7, unread: false }),
    ]);

    renderPage();

    const [unread, read] = await listedConversations();
    expect(within(unread).getByText('Unread')).toBeInTheDocument();
    expect(within(read).queryByText('Unread')).not.toBeInTheDocument();
  });

  // US-30 AC3: selecting a conversation opens it in full (the server marks it read).
  it('opens the conversation I select', async () => {
    service.getConversations.mockResolvedValue([conversation({ applicationId: 7 })]);
    const user = userEvent.setup();

    renderPage();

    await user.click(await screen.findByRole('button', { name: /Tutor for CSCI 2110/ }));

    expect(screen.getByText('Now at /applications/7/messages')).toBeInTheDocument();
  });

  it('says so when there are no conversations yet', async () => {
    service.getConversations.mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText('No conversations yet')).toBeInTheDocument();
  });

  it('offers a retry when the conversations cannot be loaded', async () => {
    service.getConversations
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce([conversation({})]);
    const user = userEvent.setup();

    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await listedConversations()).toHaveLength(1);
  });
});
