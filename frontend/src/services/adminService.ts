import api from '../lib/api';
import type { PostingSummary } from '../types';

/** One row of the admin users list (US-26). Mirrors the backend AdminUserDto. */
export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'STUDENT' | 'ADMIN';
  emailVerified: boolean;
  createdAt: string;
}

export const adminService = {
  async getUsers(): Promise<AdminUser[]> {
    const res = await api.get<AdminUser[]>('/admin/users');
    return res.data;
  },

  async getUserPostings(userId: number | string): Promise<PostingSummary[]> {
    const res = await api.get<PostingSummary[]>(`/admin/users/${userId}/postings`);
    return res.data;
  },

  async getAllPostings(): Promise<PostingSummary[]> {
    const res = await api.get<PostingSummary[]>('/admin/postings');
    return res.data;
  },
};
