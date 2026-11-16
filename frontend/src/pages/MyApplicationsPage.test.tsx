import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyApplicationsPage from './MyApplicationsPage';
import { applicationService } from '../services/applicationService';
import { paymentService } from '../services/paymentService';
import type { Application, Payment } from '../types';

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

const service = vi.mocked(applicationService);
const payment = vi.mocked(paymentService);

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
