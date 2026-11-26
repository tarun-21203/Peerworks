import api from '../lib/api';
import type { Milestone, PostingSummary, Review } from '../types';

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

/** US-47 AC2: where the held payment of a disputed project goes. */
export type DisputeOutcome = 'RELEASE' | 'REFUND';

/** US-47: one of the two students in a dispute. */
export interface DisputeParty {
  id: number;
  name: string;
  email: string;
}

/**
 * US-47: a payment dispute as an administrator sees it. Mirrors the backend
 * AdminDisputeDto: the project, both people and each side's account (AC1),
 * and once decided the outcome, note and who decided (AC2).
 */
export interface AdminDispute {
  bookingId: number;
  applicationId: number;
  postingId: number;
  postingTitle: string;
  amount: number | null;
  paymentStatus: 'HELD' | 'RELEASED' | 'REFUNDED' | 'NONE';
  scope: string;
  dueDate: string;
  poster: DisputeParty;
  applicant: DisputeParty;
  raisedByRole: 'POSTER' | 'APPLICANT';
  reason: string;
  raisedAt: string;
  response: string | null;
  respondedByRole: 'POSTER' | 'APPLICANT' | null;
  respondedAt: string | null;
  applicantHasPayoutDetails: boolean;
  milestones: Milestone[];
  status: 'OPEN' | 'RESOLVED';
  outcome: DisputeOutcome | null;
  decisionNote: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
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

  /** US-47 AC1: the open disputes, or the decided ones. */
  async getDisputes(status: AdminDispute['status'] = 'OPEN'): Promise<AdminDispute[]> {
    const res = await api.get<AdminDispute[]>('/admin/disputes', { params: { status } });
    return res.data;
  },

  /** US-47 AC1: one dispute, by the booking it was raised on. */
  async getDispute(bookingId: number | string): Promise<AdminDispute> {
    const res = await api.get<AdminDispute>(`/admin/disputes/${bookingId}`);
    return res.data;
  },

  /** US-47 AC2: release the payment to the applicant or refund it to the poster. */
  async resolveDispute(bookingId: number, outcome: DisputeOutcome, note: string): Promise<AdminDispute> {
    const res = await api.post<AdminDispute>(`/admin/disputes/${bookingId}/resolve`, { outcome, note });
    return res.data;
  },

  async getOverview(): Promise<AdminOverview> {
    const res = await api.get<AdminOverview>('/admin/overview');
    return res.data;
  },
};
