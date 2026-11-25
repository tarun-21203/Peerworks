import api from '../lib/api';
import type {
  ApiResponse,
  Booking,
  Milestone,
  MilestoneInput,
  Project,
  ProjectSummary,
  ProposeBookingInput,
  RaiseDisputeInput,
  RespondDisputeInput,
} from '../types';

/** US-32: the project a poster and their accepted applicant share, and its booking. */
export const projectService = {
  /** US-37: every project with a confirmed booking, as poster or applicant. */
  async getMyProjects(): Promise<ProjectSummary[]> {
    const res = await api.get<ApiResponse<ProjectSummary[]>>('/projects');
    return res.data.data;
  },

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

  // US-42: a dispute about a held payment

  /** AC1: either party raises a dispute with a short reason; the payment stays held. */
  async raiseDispute(bookingId: number, input: RaiseDisputeInput): Promise<Booking> {
    const res = await api.post<ApiResponse<Booking>>(`/bookings/${bookingId}/dispute`, input);
    return res.data.data;
  },

  /** AC2: the other side adds their own account to an open dispute. */
  async respondToDispute(bookingId: number, input: RespondDisputeInput): Promise<Booking> {
    const res = await api.post<ApiResponse<Booking>>(`/bookings/${bookingId}/dispute/respond`, input);
    return res.data.data;
  },

  // US-33: milestones of the confirmed booking

  async addMilestone(applicationId: number | string, input: MilestoneInput): Promise<Milestone> {
    const res = await api.post<ApiResponse<Milestone>>(`/applications/${applicationId}/milestones`, input);
    return res.data.data;
  },

  async updateMilestone(milestoneId: number, input: MilestoneInput): Promise<Milestone> {
    const res = await api.put<ApiResponse<Milestone>>(`/milestones/${milestoneId}`, input);
    return res.data.data;
  },

  async deleteMilestone(milestoneId: number): Promise<void> {
    await api.delete(`/milestones/${milestoneId}`);
  },

  /** US-34: the accepted applicant marks a milestone done for the poster to check. */
  async markMilestoneDone(milestoneId: number): Promise<Milestone> {
    const res = await api.post<ApiResponse<Milestone>>(`/milestones/${milestoneId}/done`);
    return res.data.data;
  },

  /** US-35: the poster confirms a finished milestone as complete. */
  async confirmMilestone(milestoneId: number): Promise<Milestone> {
    const res = await api.post<ApiResponse<Milestone>>(`/milestones/${milestoneId}/confirm`);
    return res.data.data;
  },

  /** US-35: the poster sends a finished milestone back to do, with a note for the applicant. */
  async sendBackMilestone(milestoneId: number, note: string): Promise<Milestone> {
    const res = await api.post<ApiResponse<Milestone>>(`/milestones/${milestoneId}/send-back`, { note });
    return res.data.data;
  },

  // US-38: cancelling the project by agreement

  async requestCancellation(applicationId: number | string, reason: string): Promise<Project> {
    const res = await api.post<ApiResponse<Project>>(`/applications/${applicationId}/cancellation`, { reason });
    return res.data.data;
  },

  async agreeToCancellation(applicationId: number | string): Promise<Project> {
    const res = await api.post<ApiResponse<Project>>(`/applications/${applicationId}/cancellation/agree`);
    return res.data.data;
  },

  async declineCancellation(applicationId: number | string): Promise<Project> {
    const res = await api.post<ApiResponse<Project>>(`/applications/${applicationId}/cancellation/decline`);
    return res.data.data;
  },

  // US-36: the poster completes the project once every milestone is complete

  async completeProject(applicationId: number | string): Promise<Project> {
    const res = await api.post<ApiResponse<Project>>(`/applications/${applicationId}/complete`);
    return res.data.data;
  },
};
