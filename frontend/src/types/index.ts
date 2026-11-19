export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  errorCode?: string;
  errors?: Record<string, string>;
}

export type CommitmentType = 'PART_TIME' | 'FLEXIBLE' | 'ONE_TIME';

export interface PostingSummary {
  id: number;
  title: string;
  description: string;
  skillNeeded?: string;
  domain: string;
  timeCommitment: string;
  commitmentType: CommitmentType;
  compensation: number;
  status: 'OPEN' | 'FILLED' | 'CLOSED';
  posterId: number;
  posterName: string;
  posterDepartment: string;
  createdAt: string;
}

/** One of the poster's own postings on My Postings (US-09). */
export interface MyPosting {
  id: number;
  title: string;
  skillNeeded: string;
  domain: string;
  timeCommitment: string;
  commitmentType: CommitmentType;
  compensation: number;
  status: 'OPEN' | 'FILLED' | 'CLOSED';
  createdAt: string;
  applicantCount: number;
  toReviewCount: number;
}

export interface PostingDetail extends PostingSummary {
  posterEmail: string | null;
  hasApplied: boolean;
  isOwner: boolean;
  // US-29: the viewer's own application on this posting, to open its conversation.
  myApplicationId: number | null;
}

/** US-29: one message in the conversation about an application. */
export interface ConversationMessage {
  id: number;
  senderId: number;
  senderName: string;
  body: string;
  mine: boolean;
  sentAt: string;
}

/** US-29: the conversation between the poster and the applicant about one application. */
export interface Conversation {
  applicationId: number;
  postingId: number;
  postingTitle: string;
  otherPersonName: string;
  canSend: boolean;
  readOnlyReason: string | null;
  messages: ConversationMessage[];
}

/** US-30: one conversation in the Messages list, with its latest message. */
export interface ConversationSummary {
  applicationId: number;
  postingId: number;
  postingTitle: string;
  otherPersonName: string;
  lastMessage: string;
  lastMessageAt: string;
  unread: boolean;
}

export interface CreatePostingInput {
  title: string;
  description: string;
  skillNeeded: string;
  domain: string;
  timeCommitment: string;
  commitmentType: CommitmentType;
  // null when the box is left empty; the API then returns "Compensation is required".
  compensation: number | null;
}

export interface Application {
  id: number;
  postingId: number;
  postingTitle: string;
  applicantId: number;
  applicantName: string;
  applicantEmail: string | null;
  applicantDepartment?: string;
  applicantBio: string | null;
  applicantInterests: Array<{ id: number; name: string }>;
  shortNote: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  // US-15 AC3: only set on the applicant's own accepted applications.
  posterName: string | null;
  posterEmail: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface ApplyPostingInput {
  shortNote: string;
}

export interface Review {
  id: number;
  applicationId: number;
  postingId: number;
  postingTitle: string;
  reviewerId: number;
  reviewerName: string;
  revieweeId: number;
  revieweeName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface ApplicationReviewStatus {
  applicationId: number;
  completedAt: string | null;
  canReview: boolean;
  hasReviewed: boolean;
}

export interface CreateReviewInput {
  rating: number;
  comment?: string | null;
}

export interface ReviewSummary {
  userId: number;
  averageRating: number;
  reviewCount: number;
  reviews: Review[];
}

// US-39: an escrow payment held for an accepted application. Payments are
// simulated, so the amount is the posting's compensation and only the last
// four card digits are ever kept.
export interface Payment {
  id: number | null;
  applicationId: number;
  amount: number | null;
  status: 'HELD' | 'NONE' | 'NO_PAYMENT_REQUIRED' | 'RELEASED';
  gatewayReference: string | null;
  cardLast4: string | null;
  createdAt: string | null;
}

export interface PayPaymentInput {
  cardNumber: string;
  expiry: string;
  cvc: string;
}

// US-40: payout details as the owner sees them. Masked: only the last four
// account digits are ever returned, never the full account number.
export interface PayoutDetails {
  accountHolderName: string;
  bankName: string;
  accountLast4: string;
  updatedAt: string;
}

export interface SavePayoutDetailsInput {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
}

export interface PayoutStatus {
  hasDetails: boolean;
}

export interface NotificationItem {
  id: number;
  type: string;
  message: string;
  isRead: boolean;
  relatedId?: number;
  createdAt: string;
}
