import api from '../lib/api';
import type { ApiResponse, Conversation, ConversationMessage } from '../types';

/** US-29: messages between the poster and the applicant about one application. */
export const messageService = {
  async getConversation(applicationId: number | string): Promise<Conversation> {
    const res = await api.get<ApiResponse<Conversation>>(`/applications/${applicationId}/messages`);
    return res.data.data;
  },

  async sendMessage(applicationId: number | string, body: string): Promise<ConversationMessage> {
    const res = await api.post<ApiResponse<ConversationMessage>>(`/applications/${applicationId}/messages`, {
      body,
    });
    return res.data.data;
  },
};
