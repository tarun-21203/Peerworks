import api from '../lib/api';
import type { ApiResponse, PayoutDetails, PayoutStatus, SavePayoutDetailsInput } from '../types';

export const payoutService = {
  async savePayoutDetails(input: SavePayoutDetailsInput): Promise<PayoutDetails> {
    const res = await api.post<ApiResponse<PayoutDetails>>('/payout-details', input);
    return res.data.data;
  },

  async getPayoutDetails(): Promise<PayoutDetails> {
    const res = await api.get<ApiResponse<PayoutDetails>>('/payout-details');
    return res.data.data;
  },

  async getPayoutStatus(): Promise<PayoutStatus> {
    const res = await api.get<ApiResponse<PayoutStatus>>('/payout-details/status');
    return res.data.data;
  },
};
