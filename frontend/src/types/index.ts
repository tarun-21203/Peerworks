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
  status: 'OPEN' | 'FILLED' | 'CLOSED' | 'REMOVED';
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

/** US-32: the agreed work the poster sends to the applicant they accepted. */
export interface Booking {
  id: number;
  scope: string;
  dueDate: string;
  // null when the two are not paying through PeerWork.
  amount: number | null;
  // A confirmed booking ends as COMPLETED (US-36) or CANCELLED (US-38), or goes IN_DISPUTE (US-42).
  status: 'PROPOSED' | 'CONFIRMED' | 'DECLINED' | 'IN_DISPUTE' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  // US-42: the dispute about a held payment; null when no dispute is open.
  disputeReason: string | null;
  disputeRaisedByRole: 'POSTER' | 'APPLICANT' | null;
  disputeRaisedAt: string | null;
  disputeResponse: string | null;
  disputeRespondedByRole: 'POSTER' | 'APPLICANT' | null;
  disputeRespondedAt: string | null;
  // US-47: an administrator's decision; null while the dispute is open or if there never was one.
  disputeOutcome: 'RELEASE' | 'REFUND' | null;
  disputeDecisionNote: string | null;
  disputeDecidedAt: string | null;
}

export interface ProposeBookingInput {
  scope: string;
  dueDate: string;
  amount?: number;
}

/** US-42: raising a dispute, or adding an account to one. */
export interface RaiseDisputeInput {
  reason: string;
}

export interface RespondDisputeInput {
  response: string;
}

/** US-32: the project a poster and their accepted applicant share. */
export interface Project {
  applicationId: number;
  postingId: number;
  postingTitle: string;
  posterName: string;
  applicantName: string;
  viewerRole: 'POSTER' | 'APPLICANT';
  status: 'AWAITING_BOOKING' | 'BOOKING_PROPOSED' | 'IN_PROGRESS' | 'IN_DISPUTE' | 'COMPLETED' | 'CANCELLED';
  booking: Booking | null;
  // US-33: the confirmed booking's milestones, soonest due first.
  milestones: Milestone[];
  // US-38: the open request to cancel, or null.
  cancellation: Cancellation | null;
}

/** US-37: one row of My projects; nextDueDate is null once the project is closed. */
export interface ProjectSummary {
  applicationId: number;
  postingId: number;
  postingTitle: string;
  viewerRole: 'POSTER' | 'APPLICANT';
  otherPersonName: string;
  status: 'IN_PROGRESS' | 'IN_DISPUTE' | 'COMPLETED' | 'CANCELLED';
  nextDueDate: string | null;
}

/** US-38: one person asked to cancel; the other is asked to agree. */
export interface Cancellation {
  requestedBy: 'POSTER' | 'APPLICANT';
  reason: string;
  requestedAt: string;
}

/** US-33: one dated step of the agreed work. */
export interface Milestone {
  id: number;
  title: string;
  dueDate: string;
  // COMPLETE once the poster confirms it (US-35); a project completes when all are (US-36).
  status: 'TO_DO' | 'AWAITING_CONFIRMATION' | 'COMPLETE';
  // US-35: the poster's note when they sent it back; cleared once it is marked done again.
  sendBackNote?: string | null;
}

export interface MilestoneInput {
  title: string;
  dueDate: string;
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
  // REFUNDED once a cancellation (US-38) or a dispute decision (US-47) returns it to the poster.
  status: 'HELD' | 'NONE' | 'NO_PAYMENT_REQUIRED' | 'RELEASED' | 'REFUNDED';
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
