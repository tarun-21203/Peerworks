import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminDisputesPage from './AdminDisputesPage';
import { adminService, type AdminDispute } from '../../services/adminService';

vi.mock('../../services/adminService', () => ({
  adminService: { getDisputes: vi.fn() },
}));

const service = vi.mocked(adminService);

function dispute(overrides: Partial<AdminDispute> = {}): AdminDispute {
  return {
    bookingId: 5,
    applicationId: 7,
    postingId: 3,
    postingTitle: 'Tutor for CSCI 2110',
    amount: 20,
    paymentStatus: 'HELD',
    scope: 'Weekly tutoring for 4 weeks',
    dueDate: '2026-12-20',
    poster: { id: 1, name: 'Sarah Chen', email: 'sarah@dal.ca' },
    applicant: { id: 2, name: 'John Doe', email: 'john@dal.ca' },
    raisedByRole: 'POSTER',
    reason: 'The work delivered was not what we agreed.',
    raisedAt: new Date().toISOString(),
    response: 'I delivered everything in the scope.',
    respondedByRole: 'APPLICANT',
    respondedAt: new Date().toISOString(),
    applicantHasPayoutDetails: true,
    milestones: [],
    status: 'OPEN',
    outcome: null,
    decisionNote: null,
    decidedByName: null,
    decidedAt: null,
    ...overrides,
  };
}

function CurrentPath() {
  return <p>Current route: {useLocation().pathname}</p>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/admin/disputes']}>
      <Routes>
        <Route path="/admin/disputes" element={<AdminDisputesPage />} />
        <Route path="/admin/disputes/:bookingId" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AdminDisputesPage (US-47)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('AC1: lists open disputes with the project, both people and each side’s account', async () => {
    service.getDisputes.mockResolvedValue([dispute()]);
    renderPage();

    expect(await screen.findByText('Tutor for CSCI 2110')).toBeInTheDocument();
    expect(service.getDisputes).toHaveBeenCalledWith('OPEN');
    expect(screen.getByText('Poster: Sarah Chen · sarah@dal.ca')).toBeInTheDocument();
    expect(screen.getByText('Applicant: John Doe · john@dal.ca')).toBeInTheDocument();
    expect(screen.getByText('$20.00 held')).toBeInTheDocument();
    expect(screen.getByText('Raised by Sarah Chen')).toBeInTheDocument();
    expect(screen.getByText('The work delivered was not what we agreed.')).toBeInTheDocument();
    expect(screen.getByText('Response from John Doe')).toBeInTheDocument();
    expect(screen.getByText('I delivered everything in the scope.')).toBeInTheDocument();
  });

  it('AC1: says so when the other side has not added their account yet', async () => {
    service.getDisputes.mockResolvedValue([
      dispute({ raisedByRole: 'APPLICANT', response: null, respondedByRole: null, respondedAt: null }),
    ]);
    renderPage();

    expect(await screen.findByText('Raised by John Doe')).toBeInTheDocument();
    expect(screen.getByText('Sarah Chen has not added their account yet.')).toBeInTheDocument();
  });

  it('opens a dispute to review and decide it', async () => {
    service.getDisputes.mockResolvedValue([dispute()]);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Review dispute' }));

    expect(await screen.findByText('Current route: /admin/disputes/5')).toBeInTheDocument();
  });

  it('shows decided disputes with their outcome and note', async () => {
    service.getDisputes.mockResolvedValueOnce([]).mockResolvedValueOnce([
      dispute({
        status: 'RESOLVED',
        outcome: 'REFUND',
        paymentStatus: 'REFUNDED',
        decisionNote: 'The work was never delivered.',
        decidedByName: 'Priya Admin',
        decidedAt: new Date().toISOString(),
      }),
    ]);
    renderPage();
    expect(await screen.findByText('No open disputes right now.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Decided' }));

    expect(await screen.findByText('Refunded to Sarah Chen')).toBeInTheDocument();
    expect(service.getDisputes).toHaveBeenLastCalledWith('RESOLVED');
    expect(screen.getByText('Note: The work was never delivered.')).toBeInTheDocument();
  });

  it('says so when no dispute has been decided yet', async () => {
    service.getDisputes.mockResolvedValue([]);
    renderPage();
    await screen.findByText('No open disputes right now.');

    await userEvent.click(screen.getByRole('button', { name: 'Decided' }));

    expect(await screen.findByText('No disputes have been decided yet.')).toBeInTheDocument();
  });

  it('reports a failed load', async () => {
    service.getDisputes.mockRejectedValue(new Error('network'));
    renderPage();

    expect(await screen.findByText('Could not load disputes. Please try again.')).toBeInTheDocument();
  });
});
