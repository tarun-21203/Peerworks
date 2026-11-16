import api from '../lib/api';
import type { ApiResponse, Booking, Project, ProposeBookingInput } from '../types';

/** US-32: the project a poster and their accepted applicant share, and its booking. */
export const projectService = {
  async getProject(applicationId: number | string): Promise<Project> {
    const res = await api.get<ApiResponse<Project>>(`/applications/${applicationId}/project`);
    return res.data.data;
  },

  async proposeBooking(applicationId: number | string, input: ProposeBookingInput): Promise<Booking> {
    const res = await api.post<ApiResponse<Booking>>(`/applications/${applicationId}/bookings`, input);
    return res.data.data;
  },

  async confirmBooking(bookingId: number): Promise<Booking> {
    const res = await api.post<ApiResponse<Booking>>(`/bookings/${bookingId}/confirm`);
    return res.data.data;
  },

  async declineBooking(bookingId: number): Promise<Booking> {
    const res = await api.post<ApiResponse<Booking>>(`/bookings/${bookingId}/decline`);
    return res.data.data;
  },
};
