import api from '../lib/api';
import type { ApiResponse, PayPaymentInput, Payment } from '../types';

export const paymentService = {
  async pay(applicationId: number, input: PayPaymentInput): Promise<Payment> {
    const res = await api.post<ApiResponse<Payment>>('/payments', { applicationId, ...input });
    return res.data.data;
  },

  async getPaymentStatus(applicationId: number): Promise<Payment> {
    const res = await api.get<ApiResponse<Payment>>(`/payments/application/${applicationId}`);
    return res.data.data;
  },
};
