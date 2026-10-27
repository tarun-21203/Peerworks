import api from '../lib/api';
import type { ApiResponse, NotificationItem } from '../types';

/** Fired on window after notifications are marked read, so the sidebar badge can refresh. */
export const NOTIFICATIONS_READ_EVENT = 'peerwork:notifications-read';

export const notificationService = {
  async getNotifications(): Promise<NotificationItem[]> {
    const res = await api.get<ApiResponse<NotificationItem[]>>('/notifications');
    return res.data.data;
  },

  async getUnreadCount(): Promise<number> {
    const res = await api.get<ApiResponse<{ unreadCount: number }>>('/notifications/unread-count');
    return res.data.data.unreadCount;
  },

  async markAsRead(id: number): Promise<void> {
    await api.put(`/notifications/${id}/read`);
    window.dispatchEvent(new Event(NOTIFICATIONS_READ_EVENT));
  },

  async markAllAsRead(): Promise<void> {
    await api.put('/notifications/read-all');
    window.dispatchEvent(new Event(NOTIFICATIONS_READ_EVENT));
  },
};
