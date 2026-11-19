import api from '../lib/api';
import type { ApiResponse, Application, ApplyPostingInput } from '../types';

export const applicationService = {
  async applyToPosting(postingId: number | string, input: ApplyPostingInput): Promise<Application> {
    const res = await api.post<ApiResponse<Application>>(`/postings/${postingId}/applications`, input);
    return res.data.data;
  },

  async getMyApplications(): Promise<Application[]> {
    const res = await api.get<ApiResponse<Application[]>>('/applications/my');
    return res.data.data;
  },

  async getPostingApplications(postingId: number | string): Promise<Application[]> {
    const res = await api.get<ApiResponse<Application[]>>(`/postings/${postingId}/applications`);
    return res.data.data;
  },

  async acceptApplication(applicationId: number | string): Promise<Application> {
    const res = await api.post<ApiResponse<Application>>(`/applications/${applicationId}/accept`);
    return res.data.data;
  },

  async declineApplication(applicationId: number | string): Promise<Application> {
    const res = await api.post<ApiResponse<Application>>(`/applications/${applicationId}/decline`);
    return res.data.data;
  },

  async markProjectComplete(applicationId: number | string): Promise<Application> {
    const res = await api.post<ApiResponse<Application>>(`/applications/${applicationId}/complete`);
    return res.data.data;
  },
};
