import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../lib/api';
import { NOTIFICATIONS_READ_EVENT, notificationService } from './notificationService';

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), put: vi.fn() } }));

describe('notificationService', () => {
  const listener = vi.fn();

  beforeEach(() => {
    vi.mocked(api.put).mockResolvedValue({ data: {} });
    window.addEventListener(NOTIFICATIONS_READ_EVENT, listener);
  });

  afterEach(() => {
    window.removeEventListener(NOTIFICATIONS_READ_EVENT, listener);
    vi.resetAllMocks();
  });

  // Marking read tells the rest of the app, so the sidebar badge can update right away.
  it('announces when one notification is marked read', async () => {
    await notificationService.markAsRead(5);

    expect(api.put).toHaveBeenCalledWith('/notifications/5/read');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('announces when all notifications are marked read', async () => {
    await notificationService.markAllAsRead();

    expect(api.put).toHaveBeenCalledWith('/notifications/read-all');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when marking read fails', async () => {
    vi.mocked(api.put).mockRejectedValue(new Error('offline'));

    await expect(notificationService.markAsRead(5)).rejects.toThrow('offline');

    expect(listener).not.toHaveBeenCalled();
  });
});
