import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationsPage from './NotificationsPage';
import { notificationService } from '../services/notificationService';
import type { NotificationItem } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/notificationService', () => ({
  notificationService: {
    getNotifications: vi.fn(),
    getUnreadCount: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  },
}));

const service = vi.mocked(notificationService);

function notification(overrides: Partial<NotificationItem>): NotificationItem {
  return {
    id: 1,
    type: 'POSTING_MATCH',
    message: 'New Software posting matches your profile: "Website Development Help"',
    isRead: false,
    relatedId: 42,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

/** Shows where a click on a notification took the student. */
function CurrentPath() {
  return <p>Now at {useLocation().pathname}</p>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/notifications']}>
      <Routes>
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="*" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function listedItems() {
  return within(await screen.findByRole('list', { name: 'Notifications' })).getAllByRole('listitem');
}

describe('NotificationsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    service.markAsRead.mockResolvedValue();
    service.markAllAsRead.mockResolvedValue();
  });

  // AC1: notifications are listed in the order the API returns them, newest first.
  it('lists my notifications newest first', async () => {
    service.getNotifications.mockResolvedValue([
      notification({ id: 2, message: 'Sarah Chen applied to your posting: "Tutor"' }),
      notification({ id: 1, message: 'You were accepted for "Website help"' }),
    ]);

    renderPage();

    const items = await listedItems();
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Sarah Chen applied to your posting');
    expect(items[1]).toHaveTextContent('You were accepted for');
  });

  // AC2: unread notifications are marked, read ones are not.
  it('marks which notifications are unread', async () => {
    service.getNotifications.mockResolvedValue([
      notification({ id: 2, isRead: false }),
      notification({ id: 1, isRead: true }),
    ]);

    renderPage();

    const [unread, read] = await listedItems();
    expect(within(unread).getByText('Unread')).toBeInTheDocument();
    expect(within(read).queryByText('Unread')).not.toBeInTheDocument();
  });

  // AC3: a matching posting opens that posting and counts as read.
  it('opens the related posting and marks the notification read', async () => {
    service.getNotifications.mockResolvedValue([notification({ id: 5, type: 'POSTING_MATCH', relatedId: 42 })]);

    renderPage();
    await userEvent.click(within((await listedItems())[0]).getByRole('button'));

    expect(service.markAsRead).toHaveBeenCalledWith(5);
    expect(await screen.findByText('Now at /postings/42')).toBeInTheDocument();
  });

  // AC3: a new applicant opens Applicant Review for that posting.
  it('opens the applicants of my posting for a new application', async () => {
    service.getNotifications.mockResolvedValue([notification({ type: 'NEW_APPLICATION', relatedId: 7 })]);

    renderPage();
    await userEvent.click(within((await listedItems())[0]).getByRole('button'));

    expect(await screen.findByText('Now at /my-postings/7/applicants')).toBeInTheDocument();
  });

  // AC3: an application outcome opens my applications.
  it.each(['APPLICATION_ACCEPTED', 'APPLICATION_NOT_SELECTED'])('opens my applications for %s', async (type) => {
    service.getNotifications.mockResolvedValue([notification({ type, relatedId: 7 })]);

    renderPage();
    await userEvent.click(within((await listedItems())[0]).getByRole('button'));

    expect(await screen.findByText('Now at /my-applications')).toBeInTheDocument();
  });

  // US-31 AC1: a message notification opens the conversation it is about.
  it('opens the conversation for a new message', async () => {
    service.getNotifications.mockResolvedValue([notification({ type: 'NEW_MESSAGE', relatedId: 7 })]);

    renderPage();
    await userEvent.click(within((await listedItems())[0]).getByRole('button'));

    expect(await screen.findByText('Now at /applications/7/messages')).toBeInTheDocument();
  });

  // US-32/US-34/US-35/US-36/US-38/US-42/US-47: booking, milestone, completion, cancellation and dispute notifications open the project.
  it.each([
    'BOOKING_PROPOSED',
    'BOOKING_DECLINED',
    'MILESTONE_DONE',
    'CANCELLATION_REQUESTED',
    'CANCELLATION_DECLINED',
    'PROJECT_CANCELLED',
    'MILESTONE_CONFIRMED',
    'MILESTONE_SENT_BACK',
    'DISPUTE_RAISED',
    'DISPUTE_RESPONDED',
    'DISPUTE_RESOLVED',
    'PROJECT_COMPLETED',
  ])('opens the project for %s', async (type) => {
    service.getNotifications.mockResolvedValue([notification({ type, relatedId: 7 })]);

    renderPage();
    await userEvent.click(within((await listedItems())[0]).getByRole('button'));

    expect(await screen.findByText('Now at /applications/7/project')).toBeInTheDocument();
  });

  it('does not mark an already read notification again', async () => {
    service.getNotifications.mockResolvedValue([notification({ isRead: true })]);

    renderPage();
    await userEvent.click(within((await listedItems())[0]).getByRole('button'));

    expect(service.markAsRead).not.toHaveBeenCalled();
    expect(await screen.findByText('Now at /postings/42')).toBeInTheDocument();
  });

  it('marks everything as read', async () => {
    service.getNotifications.mockResolvedValue([notification({ id: 2 }), notification({ id: 1 })]);

    renderPage();
    await listedItems();
    await userEvent.click(screen.getByRole('button', { name: 'Mark all as read' }));

    expect(service.markAllAsRead).toHaveBeenCalled();
    expect(screen.queryByText('Unread')).not.toBeInTheDocument();
  });

  it('says so when there are no notifications yet', async () => {
    service.getNotifications.mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument();
  });

  it('offers a retry when the notifications cannot be loaded', async () => {
    service.getNotifications.mockRejectedValueOnce(new Error('offline'));
    service.getNotifications.mockResolvedValueOnce([notification({ message: 'Back again' })]);

    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Back again')).toBeInTheDocument();
  });
});
