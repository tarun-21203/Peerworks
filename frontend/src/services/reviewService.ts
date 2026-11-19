import api from '../lib/api';
import type {
  ApiResponse,
  ApplicationReviewStatus,
  CreateReviewInput,
  Review,
  ReviewSummary,
} from '../types';

export const reviewService = {
  async getApplicationStatus(applicationId: number): Promise<ApplicationReviewStatus> {
    const res = await api.get<ApiResponse<ApplicationReviewStatus>>(
      `/reviews/applications/${applicationId}`,
    );
    return res.data.data;
  },

  async createReview(applicationId: number, input: CreateReviewInput): Promise<Review> {
    const res = await api.post<ApiResponse<Review>>(
      `/reviews/applications/${applicationId}`,
      input,
    );
    return res.data.data;
  },

  async getUserReviews(userId: number): Promise<ReviewSummary> {
    const res = await api.get<ApiResponse<ReviewSummary>>(`/reviews/users/${userId}`);
    return res.data.data;
  },
};
