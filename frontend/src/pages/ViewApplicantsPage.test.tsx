import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ApplicantsPage from './ViewApplicantsPage';
import { applicationService } from '../services/applicationService';
import { paymentService } from '../services/paymentService';
import { reviewService } from '../services/reviewService';
import type { Application, Payment } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/applicationService', () => ({
  applicationService: {
    getPostingApplications: vi.fn(),
    acceptApplication: vi.fn(),
    declineApplication: vi.fn(),
    markProjectComplete: vi.fn(),
  },
}));

vi.mock('../services/paymentService', () => ({
  paymentService: {
    pay: vi.fn(),
    getPaymentStatus: vi.fn(),
    markComplete: vi.fn(),
  },
}));

vi.mock('../services/reviewService', () => ({
  reviewService: {
    getApplicationStatus: vi.fn(),
    createReview: vi.fn(),
    getUserReviews: vi.fn(),
  },
}));

const service = vi.mocked(applicationService);
const payment = vi.mocked(paymentService);
const reviews = vi.mocked(reviewService);

function noPayment(applicationId: number): Payment {
  return {
    id: null,
    applicationId,
    amount: null,
    status: 'NONE',
    gatewayReference: null,
    cardLast4: null,
    createdAt: null,
  };
}

function heldPayment(applicationId: number): Payment {
  return {
    id: 1,
    applicationId,
    amount: 20,
    status: 'HELD',
    gatewayReference: 'sim-123',
    cardLast4: '4242',
    createdAt: new Date().toISOString(),
  };
}

function releasedPayment(applicationId: number): Payment {
  return {
    id: 1,
    applicationId,
    amount: 20,
    status: 'RELEASED',
    gatewayReference: 'sim-123',
    cardLast4: '4242',
    createdAt: new Date().toISOString(),
  };
}

function apiError(status: number, data: object) {
  return new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  });
}

function noReviewSummary(userId: number) {
  return { userId, averageRating: 0, reviewCount: 0, reviews: [] };
}

function applicant(overrides: Partial<Application>): Application {
  return {
    id: 7,
    postingId: 3,
    postingTitle: 'Tutor for CSCI 2110',
    applicantId: 2,
    applicantName: 'Priya Nair',
    applicantEmail: 'priya@dal.ca',
    applicantDepartment: 'Computer Science',
    applicantBio: null,
    applicantInterests: [],
    shortNote: 'I can help.',
    status: 'PENDING',
    posterName: null,
    posterEmail: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
    ...overrides,
  };
}

/** Shows where the Message button took the poster. */
function CurrentPath() {
  return <p>Now at {useLocation().pathname}</p>;
}

function renderPage() {
  if (!reviews.getUserReviews.getMockImplementation()) {
    reviews.getUserReviews.mockImplementation(async (userId) => noReviewSummary(userId));
  }

  render(
    <MemoryRouter initialEntries={['/my-postings/3/applicants']}>
      <Routes>
        <Route path="/my-postings/:id/applicants" element={<ApplicantsPage />} />
        <Route path="*" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function cardFor(name: string) {
  const applicantName = await screen.findByText(name);
  return applicantName.closest('.MuiCard-root') as HTMLElement;
}

describe('ApplicantsPage messaging', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // US-29 AC1: the poster can start the conversation with any applicant.
  it('lets the poster message each applicant', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 7, applicantName: 'Priya Nair' }),
      applicant({ id: 8, applicantId: 4, applicantName: 'John Doe', status: 'DECLINED' }),
    ]);
    const user = userEvent.setup();

    renderPage();

    expect(await screen.findByRole('link', { name: 'Message John Doe' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Message Priya Nair' }));

    expect(screen.getByText('Now at /applications/7/messages')).toBeInTheDocument();
  });

  // US-32: the poster opens the project with the applicant they accepted.
  it('lets the poster open the project with the accepted applicant only', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
      applicant({ id: 9, applicantId: 4, applicantName: 'Sam Lee', status: 'DECLINED' }),
    ]);
    const user = userEvent.setup();

    renderPage();

    expect(within(await cardFor('Sam Lee')).queryByRole('link', { name: /Open project/ })).toBeNull();
    await user.click(screen.getByRole('link', { name: 'Open project with John Doe' }));

    expect(screen.getByText('Now at /applications/8/project')).toBeInTheDocument();
  });

  it('hides pending status but keeps details and review actions', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 7, applicantName: 'Priya Nair', status: 'PENDING' }),
    ]);

    renderPage();

    const pendingCard = within(await cardFor('Priya Nair'));
    expect(pendingCard.queryByText('Pending')).toBeNull();
    expect(pendingCard.getByRole('button', { name: 'View details' })).toBeInTheDocument();
    expect(pendingCard.getByRole('button', { name: 'Accept' })).toBeInTheDocument();
    expect(pendingCard.getByRole('button', { name: 'Decline' })).toBeInTheDocument();
  });

  it('shows status and details for accepted and declined applicants', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
      applicant({ id: 9, applicantName: 'Sam Lee', status: 'DECLINED' }),
    ]);

    renderPage();

    const acceptedCard = within(await cardFor('John Doe'));
    expect(acceptedCard.getByText('Accepted')).toBeInTheDocument();
    expect(acceptedCard.getByRole('button', { name: 'View details' })).toBeInTheDocument();

    const declinedCard = within(await cardFor('Sam Lee'));
    expect(declinedCard.getByText('Declined')).toBeInTheDocument();
    expect(declinedCard.getByRole('button', { name: 'View details' })).toBeInTheDocument();
  });
});

describe('ApplicantsPage applicant reviews (US-43)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('shows applicant averages and reviews before the poster decides', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 7, applicantId: 2, applicantName: 'Priya Nair' }),
      applicant({ id: 8, applicantId: 4, applicantName: 'John Doe' }),
    ]);
    reviews.getUserReviews.mockImplementation(async (userId) =>
      userId === 2
        ? {
            userId,
            averageRating: 4.5,
            reviewCount: 2,
            reviews: [
              {
                id: 1,
                applicationId: 10,
                postingId: 5,
                postingTitle: 'Previous project',
                reviewerId: 3,
                reviewerName: 'Jordan Lee',
                revieweeId: 2,
                revieweeName: 'Priya Nair',
                rating: 5,
                comment: 'Reliable and clear.',
                createdAt: new Date().toISOString(),
              },
              {
                id: 2,
                applicationId: 11,
                postingId: 6,
                postingTitle: 'Another project',
                reviewerId: 5,
                reviewerName: 'Casey Kim',
                revieweeId: 2,
                revieweeName: 'Priya Nair',
                rating: 4,
                comment: null,
                createdAt: new Date().toISOString(),
              },
            ],
          }
        : noReviewSummary(userId),
    );

    renderPage();

    const priyaReviews = within(await screen.findByRole('group', { name: 'Reviews for Priya Nair' }));
    expect(await priyaReviews.findByText('Average rating: 4.5 / 5 (2 reviews)')).toBeInTheDocument();
    expect(priyaReviews.getByText('5/5 from Jordan Lee')).toBeInTheDocument();
    expect(priyaReviews.getByText('Reliable and clear.')).toBeInTheDocument();
    expect(priyaReviews.getByText('4/5 from Casey Kim')).toBeInTheDocument();
    expect(reviews.getUserReviews).toHaveBeenCalledWith(2);
    expect(reviews.getUserReviews).toHaveBeenCalledWith(4);

    const johnReviews = within(await screen.findByRole('group', { name: 'Reviews for John Doe' }));
    expect(johnReviews.getByText('no reviews yet')).toBeInTheDocument();
  });

  it('shows review-loading errors on the relevant applicant card', async () => {
    service.getPostingApplications.mockResolvedValue([applicant({ id: 7, applicantId: 2 })]);
    reviews.getUserReviews.mockRejectedValue(
      apiError(503, { message: 'Reviews are temporarily unavailable.' }),
    );

    renderPage();

    const applicantCard = within(await screen.findByRole('group', { name: 'Reviews for Priya Nair' }));
    expect(await applicantCard.findByText('Reviews are temporarily unavailable.')).toBeInTheDocument();
  });
});

describe('ApplicantsPage payments (US-39)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    payment.getPaymentStatus.mockResolvedValue(noPayment(8));
  });

  // US-39 AC1: the poster pays on the accepted application and the amount is held.
  it('lets the poster pay into escrow on an accepted application', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.pay.mockResolvedValue(heldPayment(8));
    const user = userEvent.setup();

    renderPage();

    const card = within(await cardFor('John Doe'));
    await user.click(card.getByRole('button', { name: 'Pay into escrow' }));

    await user.type(screen.getByLabelText('Card number'), '4242424242424242');
    await user.type(screen.getByLabelText('Expiry (MM/YY)'), '12/29');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Pay' }));

    expect(payment.pay).toHaveBeenCalledWith(8, {
      cardNumber: '4242424242424242',
      expiry: '12/29',
      cvc: '123',
    });
    expect(await screen.findByText('Payment held')).toBeInTheDocument();
    expect(within(await cardFor('John Doe')).queryByRole('button', { name: 'Pay into escrow' }))
      .toBeNull();
  });

  it('shows the held status instead of the pay button when already paid', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue(heldPayment(8));

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByText('Payment held')).toBeInTheDocument();
    expect(card.queryByRole('button', { name: 'Pay into escrow' })).toBeNull();
  });

  it('shows no pay button on pending or declined applications', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 7, applicantName: 'Priya Nair', status: 'PENDING' }),
      applicant({ id: 9, applicantName: 'Sam Lee', status: 'DECLINED' }),
    ]);

    renderPage();

    expect(screen.queryByRole('button', { name: 'Pay into escrow' })).toBeNull();
  });
});

describe('ApplicantsPage payments (US-41)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    payment.getPaymentStatus.mockResolvedValue(noPayment(8));
    reviews.getApplicationStatus.mockResolvedValue({
      applicationId: 8,
      completedAt: new Date().toISOString(),
      canReview: false,
      hasReviewed: true,
    });
  });

  // US-41 AC1: the poster releases the held payment by marking the project complete.
  it('shows the complete button when the payment is held', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue(heldPayment(8));

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByText('Payment held')).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'Mark project complete' })).toBeInTheDocument();
    expect(card.queryByRole('button', { name: 'Pay into escrow' })).toBeNull();
  });

  // US-41 AC2: no release path exists before completion.
  it('allows independent completion when no payment is held', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByRole('button', { name: 'Pay into escrow' })).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'Mark project complete' })).toBeInTheDocument();
  });

  it('keeps the existing payment status response and offers independent completion', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue(noPayment(8));

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByRole('button', { name: 'Mark project complete' })).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'Pay into escrow' })).toBeInTheDocument();
  });

  it('shows the released chip instead of the complete button when already released', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue(releasedPayment(8));

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByText('Payment released')).toBeInTheDocument();
    expect(card.queryByRole('button', { name: 'Mark project complete' })).toBeNull();
    expect(card.queryByRole('button', { name: 'Pay into escrow' })).toBeNull();
  });

  // US-47 (and US-38): a refunded payment went back to the poster, so there is nothing to pay or complete.
  it('shows the refunded chip instead of the pay and complete buttons once refunded', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue({ ...releasedPayment(8), status: 'REFUNDED' });

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByText('Payment refunded')).toBeInTheDocument();
    expect(card.queryByRole('button', { name: 'Mark project complete' })).toBeNull();
    expect(card.queryByRole('button', { name: 'Pay into escrow' })).toBeNull();
  });

  it('releases the payment and shows the released chip', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue(heldPayment(8));
    payment.markComplete.mockResolvedValue(releasedPayment(8));
    const user = userEvent.setup();

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByText('Payment held')).toBeInTheDocument();
    await user.click(card.getByRole('button', { name: 'Mark project complete' }));

    expect(payment.markComplete).toHaveBeenCalledWith(8);
    expect(await screen.findByText('Payment released')).toBeInTheDocument();
    expect(
      within(await cardFor('John Doe')).queryByRole('button', { name: 'Mark project complete' }),
    ).toBeNull();
  });

  it('shows the error plainly when release fails', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue(heldPayment(8));
    payment.markComplete.mockRejectedValue(
      apiError(409, { message: 'Applicant has not set up payout details yet.' }),
    );
    const user = userEvent.setup();

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByText('Payment held')).toBeInTheDocument();
    await user.click(card.getByRole('button', { name: 'Mark project complete' }));

    expect(await screen.findByText('Applicant has not set up payout details yet.')).toBeInTheDocument();
    expect(screen.queryByText('Payment released')).toBeNull();
  });

  it('lets the poster review the accepted applicant after completing a no-payment project', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue(noPayment(8));
    service.markProjectComplete.mockResolvedValue(
      applicant({
        id: 8,
        applicantName: 'John Doe',
        status: 'ACCEPTED',
        completedAt: new Date().toISOString(),
      }),
    );
    reviews.getApplicationStatus.mockResolvedValue({
      applicationId: 8,
      completedAt: new Date().toISOString(),
      canReview: true,
      hasReviewed: false,
    });
    reviews.createReview.mockResolvedValue({
      id: 1,
      applicationId: 8,
      postingId: 3,
      postingTitle: 'Tutor for CSCI 2110',
      reviewerId: 1,
      reviewerName: 'Poster',
      revieweeId: 2,
      revieweeName: 'John Doe',
      rating: 5,
      comment: null,
      createdAt: new Date().toISOString(),
    });
    const user = userEvent.setup();

    renderPage();

    const cardElement = await cardFor('John Doe');
    const card = within(cardElement);
    await user.click(await card.findByRole('button', { name: 'Mark project complete' }));

    const reviewGroup = await card.findByRole('group', { name: 'Review John Doe' });
    await user.click(within(reviewGroup).getByRole('radio', { name: '5 Stars' }));
    await user.click(within(reviewGroup).getByRole('button', { name: 'Submit review' }));

    expect(service.markProjectComplete).toHaveBeenCalledWith(8);
    expect(payment.markComplete).not.toHaveBeenCalled();
    expect(reviews.createReview).toHaveBeenCalledWith(8, { rating: 5, comment: null });
    expect(await within(cardElement).findByText('Review submitted. Thank you.')).toBeInTheDocument();
  });

  it('does not offer a review while the project is incomplete', async () => {
    service.getPostingApplications.mockResolvedValue([
      applicant({ id: 8, applicantName: 'John Doe', status: 'ACCEPTED' }),
    ]);
    payment.getPaymentStatus.mockResolvedValue(heldPayment(8));

    renderPage();

    const card = within(await cardFor('John Doe'));
    expect(await card.findByRole('button', { name: 'Mark project complete' })).toBeInTheDocument();
    expect(card.queryByRole('button', { name: 'Submit review' })).toBeNull();
    expect(reviews.getApplicationStatus).not.toHaveBeenCalled();
  });
});
