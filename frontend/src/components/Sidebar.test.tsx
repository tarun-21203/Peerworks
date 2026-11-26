import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Sidebar from './Sidebar';
import { NOTIFICATIONS_READ_EVENT, notificationService } from '../services/notificationService';

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'STUDENT' }, logout: vi.fn() }),
}));

vi.mock('../services/notificationService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/notificationService')>()),
  notificationService: { getUnreadCount: vi.fn() },
}));

const getUnreadCount = vi.mocked(notificationService.getUnreadCount);

function renderSidebar() {
  render(
    <MemoryRouter>
      <Sidebar />
    </MemoryRouter>,
  );
}

describe('Sidebar notification badge', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it('shows the unread count', async () => {
    getUnreadCount.mockResolvedValue(3);

    renderSidebar();

    expect(await screen.findByText('3')).toBeInTheDocument();
  });

  // US-21 AC2: a new notification shows up within 30 seconds without a reload.
  it('re-checks the unread count every 30 seconds', async () => {
    getUnreadCount.mockResolvedValueOnce(0).mockResolvedValueOnce(1);

    renderSidebar();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(await screen.findByText('1')).toBeInTheDocument();
  });

  // US-24: reading notifications updates the badge straight away.
  it('updates the count as soon as notifications are marked read', async () => {
    getUnreadCount.mockResolvedValueOnce(2).mockResolvedValueOnce(0);

    renderSidebar();
    expect(await screen.findByText('2')).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event(NOTIFICATIONS_READ_EVENT));
    });

    await vi.waitFor(() => expect(screen.queryByText('2')).not.toBeInTheDocument());
  });
});

describe('Sidebar Messages link', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  // US-30 AC1: students open their conversations from Messages in the sidebar.
  it('shows Messages in the navigation', async () => {
    getUnreadCount.mockResolvedValue(0);

    renderSidebar();

    expect(await screen.findByRole('button', { name: 'Messages' })).toBeInTheDocument();
  });
});

// US-37: My projects sits in the sidebar next to My applications and My postings.
describe('Sidebar My projects link', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  function Location() {
    return <span data-testid="location">{useLocation().pathname}</span>;
  }

  it('opens My projects', async () => {
    getUnreadCount.mockResolvedValue(0);
    render(
      <MemoryRouter initialEntries={['/postings']}>
        <Sidebar />
        <Routes>
          <Route path="*" element={<Location />} />
        </Routes>
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByText('My projects'));

    expect(screen.getByTestId('location')).toHaveTextContent('/my-projects');
  });
});
