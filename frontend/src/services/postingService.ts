import api from '../lib/api';
import type { ApiResponse, CreatePostingInput, MyPosting, PostingDetail, PostingSummary } from '../types';

export const postingService = {
  async getOpenPostings(filters?: {
    domain?: string;
    commitmentType?: string;
    search?: string;
    matchInterests?: boolean;
  }): Promise<PostingSummary[]> {
    const params: Record<string, string> = {};
    // US-13: the backend reads the student's profile interests and filters by them.
    if (filters?.matchInterests) {
      params.matchInterests = 'true';
    }
    if (filters?.domain && filters.domain !== 'All') {
      params.domain = filters.domain;
    }
    if (
      filters?.commitmentType &&
      filters.commitmentType !== 'Any commitment' &&
      filters.commitmentType !== 'ALL'
    ) {
      params.commitmentType = filters.commitmentType;
    }
    if (filters?.search && filters.search.trim()) {
      params.q = filters.search.trim();
    }

    const res = await api.get<ApiResponse<PostingSummary[]>>('/postings', { params });
    return res.data.data;
  },

  async getPostingById(id: number | string): Promise<PostingDetail> {
    const res = await api.get<ApiResponse<PostingDetail>>(`/postings/${id}`);
    return res.data.data;
  },

  async createPosting(data: CreatePostingInput): Promise<PostingDetail> {
    const res = await api.post<ApiResponse<PostingDetail>>('/postings', data);
    return res.data.data;
  },

  async updatePosting(id: number | string, data: CreatePostingInput): Promise<PostingDetail> {
    const res = await api.put<ApiResponse<PostingDetail>>(`/postings/${id}`, data);
    return res.data.data;
  },

  async closePosting(id: number | string): Promise<PostingDetail> {
    const res = await api.post<ApiResponse<PostingDetail>>(`/postings/${id}/close`);
    return res.data.data;
  },

  async getMyPostings(): Promise<MyPosting[]> {
    const res = await api.get<ApiResponse<MyPosting[]>>('/postings/my');
    return res.data.data;
  },
};
