import type { ReactNode } from 'react';
import { render, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyApplicationsPage from './MyApplicationsPage';
import { applicationService } from '../services/applicationService';
import { paymentService } from '../services/paymentService';
import { payoutService } from '../services/payoutService';
import { reviewService } from '../services/reviewService';
import type { Application, Payment, PayoutDetails, Review } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/applicationService', () => ({
  applicationService: { getMyApplications: vi.fn() },
}));

vi.mock('../services/paymentService', () => ({
  paymentService: {
    pay: vi.fn(),
    getPaymentStatus: vi.fn(),
  },
}));

vi.mock('../services/payoutService', () => ({
  payoutService: {
    savePayoutDetails: vi.fn(),
    getPayoutDetails: vi.fn(),
    getPayoutStatus: vi.fn(),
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
const payout = vi.mocked(payoutService);
const reviews = vi.mocked(reviewService);

function payoutDetails(): PayoutDetails {
  return {
    accountHolderName: 'Jane Doe',
    bankName: 'Scotiabank',
    accountLast4: '1234',
    updatedAt: new Date().toISOString(),
  };
}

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

function application(overrides: Record<string, unknown>): Application {
  return {
    id: 1,
    postingId: 10,
    postingTitle: 'Website Development Help',
    applicantId: 5,
    applicantName: 'John Doe',
    applicantEmail: 'john@dal.ca',
    applicantBio: null,
    applicantInterests: [],
    shortNote: 'I can help.',
    status: 'PENDING',
    posterName: null,
    posterEmail: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
    ...overrides,
  } as Application;
}

/** Shows where a click on an application took the student. */
function CurrentPath() {
  return <p>Now at {useLocation().pathname}</p>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/applications']}>
      <Routes>
        <Route path="/applications" element={<MyApplicationsPage />} />
        <Route path="*" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function cardFor(title: string) {
  const heading = await screen.findByText(title);
  return heading.closest('.MuiCard-root') as HTMLElement;
}

describe('MyApplicationsPage (US-15)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    payment.getPaymentStatus.mockResolvedValue(noPayment(2));
    payout.getPayoutStatus.mockResolvedValue({ hasDetails: false });
    service.getMyApplications.mockResolvedValue([
      application({ id: 1, postingId: 11, postingTitle: 'Pending job', status: 'PENDING' }),
      application({
        id: 2,
        postingId: 12,
        postingTitle: 'Accepted job',
        status: 'ACCEPTED',
        posterName: 'Sarah Chen',
        posterEmail: 'sarah@dal.ca',
      }),
      application({ id: 3, postingId: 13, postingTitle: 'Declined job', status: 'DECLINED' }),
    ]);
  });

  it('AC1: shows each application with its status', async () => {
    renderPage();

    expect(within(await cardFor('Pending job')).getByText('Pending')).toBeInTheDocument();
    expect(within(await cardFor('Accepted job')).getByText('Accepted')).toBeInTheDocument();
  });

  it('AC2: a declined application reads "Not selected", never "Declined"', async () => {
    renderPage();

    const card = await cardFor('Declined job');
    expect(within(card).getByText('Not selected')).toBeInTheDocument();
    // Exact match: the posting title "Declined job" must not count as a status label.
    expect(screen.queryByText(/^declined$/i)).toBeNull();
  });

  it("AC3: an accepted application shows the poster's contact details", async () => {
    renderPage();

    const card = await cardFor('Accepted job');
    expect(within(card).getByText('Sarah Chen')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'sarah@dal.ca' })).toHaveAttribute(
      'href',
      'mailto:sarah@dal.ca',
    );
    expect(within(card).getByRole('group', { name: 'Poster contact information' })).toHaveStyle({
      width: '100%',
    });
    expect(within(card).queryByText('I can help.')).toBeNull();
  });

  it('pending and declined applications show no contact details', async () => {
    renderPage();

    expect(within(await cardFor('Pending job')).queryByRole('link', { name: /@/ })).toBeNull();
    expect(within(await cardFor('Declined job')).queryByRole('link', { name: /@/ })).toBeNull();
  });

  // US-32: the accepted applicant reaches the project to answer the booking.
  it('an accepted application opens its project', async () => {
    renderPage();

    const card = await cardFor('Accepted job');
    expect(within(await cardFor('Pending job')).queryByRole('link', { name: 'Open project' })).toBeNull();
    await userEvent.click(within(card).getByRole('link', { name: 'Open project' }));

    expect(await screen.findByText('Now at /applications/2/project')).toBeInTheDocument();
  });

  it('clicking an application opens its posting', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('link', { name: 'Pending job' }));

    expect(await screen.findByText('Now at /postings/11')).toBeInTheDocument();
  });

  it('shows the empty state when there are no applications', async () => {
    service.getMyApplications.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText('You haven’t applied to any postings yet')).toBeInTheDocument();
  });
});

describe('MyApplicationsPage payments (US-39)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    payout.getPayoutStatus.mockResolvedValue({ hasDetails: false });
    service.getMyApplications.mockResolvedValue([
      application({ id: 1, postingId: 11, postingTitle: 'Pending job', status: 'PENDING' }),
      application({
        id: 2,
        postingId: 12,
        postingTitle: 'Accepted job',
        status: 'ACCEPTED',
        posterName: 'Sarah Chen',
        posterEmail: 'sarah@dal.ca',
      }),
    ]);
  });

  // US-39 AC1: the applicant can see the payment status 'held'.
  it('shows the held payment on an accepted application', async () => {
    payment.getPaymentStatus.mockResolvedValue(heldPayment(2));

    renderPage();

    const card = await cardFor('Accepted job');
    expect(await within(card).findByText('Payment held')).toBeInTheDocument();
  });

  it('shows no held payment when nothing is held yet', async () => {
    payment.getPaymentStatus.mockResolvedValue(noPayment(2));

    renderPage();

    const card = await cardFor('Accepted job');
    expect(within(card).queryByText('Payment held')).toBeNull();
  });
});

describe('MyApplicationsPage payout section (US-40)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    payment.getPaymentStatus.mockResolvedValue(noPayment(2));
    payout.getPayoutStatus.mockResolvedValue({ hasDetails: false });
    payout.getPayoutDetails.mockResolvedValue(payoutDetails());
    service.getMyApplications.mockResolvedValue([
      application({ id: 1, postingId: 11, postingTitle: 'Pending job', status: 'PENDING' }),
      application({
        id: 2,
        postingId: 12,
        postingTitle: 'Accepted job',
        status: 'ACCEPTED',
        posterName: 'Sarah Chen',
        posterEmail: 'sarah@dal.ca',
      }),
    ]);
  });

  // US-40 AC2: with an accepted booking and no payout details, the student is nudged to set them up.
  it('shows the set-up nudge when an accepted application has no payout details', async () => {
    renderPage();

    expect(await screen.findByRole('button', { name: 'Set up payout details' })).toBeInTheDocument();
  });

  it('shows the set-up chip and masked ending when payout details exist', async () => {
    payout.getPayoutStatus.mockResolvedValue({ hasDetails: true });

    renderPage();

    expect(await screen.findByText('Payout details set up')).toBeInTheDocument();
    expect(screen.getByText('Account ending in 1234')).toBeInTheDocument();
  });

  it('shows no payout section without an accepted application', async () => {
    service.getMyApplications.mockResolvedValue([
      application({ id: 1, postingId: 11, postingTitle: 'Pending job', status: 'PENDING' }),
    ]);
    renderPage();

    await screen.findByText('Pending job');
    expect(screen.queryByText('Set up payout details')).toBeNull();
    expect(screen.queryByText('Payout details set up')).toBeNull();
  });

  it('opens the payout form from the nudge', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Set up payout details' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Account holder name')).toBeInTheDocument();
  });

  it('refreshes the section after saving payout details', async () => {
    payout.getPayoutStatus
      .mockResolvedValueOnce({ hasDetails: false })
      .mockResolvedValue({ hasDetails: true });
    payout.savePayoutDetails.mockResolvedValue(payoutDetails());

    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Set up payout details' }));
    await user.type(screen.getByLabelText('Account holder name'), 'Jane Doe');
    await user.type(screen.getByLabelText('Bank name'), 'Scotiabank');
    await user.type(screen.getByLabelText('Account number'), '1231234');
    await user.click(screen.getByRole('button', { name: 'Save payout details' }));

    // Saving closes the dialog (its exit transition keeps the masked ending
    // mounted briefly, so wait it out before asserting the page section).
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
    expect(screen.getByText('Payout details set up')).toBeInTheDocument();
    expect(screen.getByText('Account ending in 1234')).toBeInTheDocument();
  });
});

describe('MyApplicationsPage payments (US-41)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    payout.getPayoutStatus.mockResolvedValue({ hasDetails: false });
    service.getMyApplications.mockResolvedValue([
      application({ id: 1, postingId: 11, postingTitle: 'Pending job', status: 'PENDING' }),
      application({
        id: 2,
        postingId: 12,
        postingTitle: 'Accepted job',
        status: 'ACCEPTED',
        posterName: 'Sarah Chen',
        posterEmail: 'sarah@dal.ca',
      }),
    ]);
  });

  // US-41 AC1/AC3: the applicant sees the payment status 'released'.
  it('shows the released payment on an accepted application', async () => {
    payment.getPaymentStatus.mockResolvedValue(releasedPayment(2));

    renderPage();

    const card = await cardFor('Accepted job');
    expect(await within(card).findByText('Payment released')).toBeInTheDocument();
  });

  // US-47 (and US-38): the applicant sees the payment went back to the poster.
  it('shows a refunded payment on an accepted application', async () => {
    payment.getPaymentStatus.mockResolvedValue({ ...releasedPayment(2), status: 'REFUNDED' });

    renderPage();

    const card = await cardFor('Accepted job');
    expect(await within(card).findByText('Payment refunded')).toBeInTheDocument();
    expect(within(card).queryByText('Payment released')).toBeNull();
  });

  it('shows no released payment while the payment is still held', async () => {
    payment.getPaymentStatus.mockResolvedValue(heldPayment(2));

    renderPage();

    const card = await cardFor('Accepted job');
    expect(await within(card).findByText('Payment held')).toBeInTheDocument();
    expect(within(card).queryByText('Payment released')).toBeNull();
  });
});

describe('MyApplicationsPage reviews', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    payment.getPaymentStatus.mockResolvedValue(releasedPayment(2));
    payout.getPayoutStatus.mockResolvedValue({ hasDetails: false });
    service.getMyApplications.mockResolvedValue([
      application({
        id: 2,
        postingId: 12,
        postingTitle: 'Completed job',
        status: 'ACCEPTED',
        posterName: 'Sarah Chen',
        posterEmail: 'sarah@dal.ca',
        completedAt: new Date().toISOString(),
      }),
    ]);
    reviews.getApplicationStatus.mockResolvedValue({
      applicationId: 2,
      completedAt: new Date().toISOString(),
      canReview: true,
      hasReviewed: false,
    });
    reviews.createReview.mockResolvedValue({
      id: 1,
      applicationId: 2,
      postingId: 12,
      postingTitle: 'Completed job',
      reviewerId: 5,
      reviewerName: 'John Doe',
      revieweeId: 1,
      revieweeName: 'Sarah Chen',
      rating: 5,
      comment: 'Great work',
      createdAt: new Date().toISOString(),
    } satisfies Review);
  });

  it('lets the accepted applicant submit one review after completion', async () => {
    const user = userEvent.setup();
    renderPage();

    const card = await cardFor('Completed job');
    expect(await within(card).findByRole('group', { name: 'Review Sarah Chen' })).toBeInTheDocument();
    await user.click(within(card).getByRole('radio', { name: '5 Stars' }));
    await user.type(within(card).getByLabelText('Comment (optional)'), 'Great work');
    await user.click(within(card).getByRole('button', { name: 'Submit review' }));

    expect(reviews.createReview).toHaveBeenCalledWith(2, { rating: 5, comment: 'Great work' });
    expect(await within(card).findByText('Review submitted. Thank you.')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Submit review' })).toBeNull();
  });

  it('does not show a review form for an incomplete application', async () => {
    service.getMyApplications.mockResolvedValue([
      application({
        id: 2,
        postingId: 12,
        postingTitle: 'Active job',
        status: 'ACCEPTED',
        posterName: 'Sarah Chen',
        completedAt: null,
      }),
    ]);
    renderPage();

    const card = await cardFor('Active job');
    expect(within(card).queryByRole('button', { name: 'Submit review' })).toBeNull();
    expect(reviews.getApplicationStatus).not.toHaveBeenCalled();
  });

  it('shows that the review was already submitted instead of offering another form', async () => {
    reviews.getApplicationStatus.mockResolvedValue({
      applicationId: 2,
      completedAt: new Date().toISOString(),
      canReview: false,
      hasReviewed: true,
    });
    renderPage();

    const card = await cardFor('Completed job');
    expect(await within(card).findByText('You have already reviewed Sarah Chen.')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Submit review' })).toBeNull();
  });
});
