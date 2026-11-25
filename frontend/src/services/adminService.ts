import api from '../lib/api';
import type { PostingSummary, Review } from '../types';

/**
 * One row of the admin users list (US-26), with the suspension state (US-46).
 * Mirrors the backend AdminUserDto; suspendedAt and suspensionReason are only
 * present while the user is suspended.
 */
export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'STUDENT' | 'ADMIN';
  emailVerified: boolean;
  createdAt: string;
  suspended: boolean;
  suspendedAt?: string;
  suspensionReason?: string;
}

/** Overview counts (US-28). Mirrors the backend AdminOverviewDto. */
export interface AdminOverview {
  userCount: number;
  postingCount: number;
  matchCount: number;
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

  /** US-46 AC1: suspend a user with a short reason. */
  async suspendUser(userId: number, reason: string): Promise<AdminUser> {
    const res = await api.post<AdminUser>(`/admin/users/${userId}/suspend`, { reason });
    return res.data;
  },

  /** US-46 AC3: reinstate a suspended user. */
  async reinstateUser(userId: number): Promise<AdminUser> {
    const res = await api.post<AdminUser>(`/admin/users/${userId}/reinstate`);
    return res.data;
  },

  async getAllPostings(): Promise<PostingSummary[]> {
    const res = await api.get<PostingSummary[]>('/admin/postings');
    return res.data;
  },

  /** US-47 AC1: remove a posting with a short reason for its author. */
  async removePosting(postingId: number | string, reason: string): Promise<void> {
    await api.post(`/admin/postings/${postingId}/remove`, { reason });
  },

  /** US-47 AC2: list active reviews for administrator moderation. */
  async getReviews(): Promise<Review[]> {
    const res = await api.get<Review[]>('/admin/reviews');
    return res.data;
  },

  /** US-47 AC2: remove a review from public profiles and rating averages. */
  async removeReview(reviewId: number): Promise<void> {
    await api.delete(`/admin/reviews/${reviewId}`);
  },

  async getOverview(): Promise<AdminOverview> {
    const res = await api.get<AdminOverview>('/admin/overview');
    return res.data;
  },
};
