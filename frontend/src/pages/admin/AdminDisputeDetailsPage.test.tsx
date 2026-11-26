import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminDisputeDetailsPage from './AdminDisputeDetailsPage';
import { adminService, type AdminDispute } from '../../services/adminService';

vi.mock('../../services/adminService', () => ({
  adminService: { getDispute: vi.fn(), resolveDispute: vi.fn() },
}));

const service = vi.mocked(adminService);
const NOTE = 'The delivered work matches the agreed scope.';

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
    milestones: [
      { id: 11, title: 'Week 1 tutoring', dueDate: '2026-12-01', status: 'COMPLETE', sendBackNote: null },
      { id: 12, title: 'Week 2 tutoring', dueDate: '2026-12-08', status: 'TO_DO', sendBackNote: null },
    ],
    status: 'OPEN',
    outcome: null,
    decisionNote: null,
    decidedByName: null,
    decidedAt: null,
    ...overrides,
  };
}

function decided(outcome: 'RELEASE' | 'REFUND'): AdminDispute {
  return dispute({
    status: 'RESOLVED',
    outcome,
    paymentStatus: outcome === 'RELEASE' ? 'RELEASED' : 'REFUNDED',
    decisionNote: NOTE,
    decidedByName: 'Priya Admin',
    decidedAt: new Date().toISOString(),
  });
}

function apiError(status: number, message: string) {
  return new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { message },
  });
}

function CurrentPath() {
  return <p>Current route: {useLocation().pathname}</p>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/admin/disputes/5']}>
      <Routes>
        <Route path="/admin/disputes/:bookingId" element={<AdminDisputeDetailsPage />} />
        <Route path="/admin/disputes" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function decide(button: string, confirm: string) {
  await userEvent.click(await screen.findByRole('button', { name: button }));
  const dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText(/note to both students/i), NOTE);
  await userEvent.click(within(dialog).getByRole('button', { name: confirm }));
}

describe('AdminDisputeDetailsPage (US-47)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('AC1: shows both people, each side’s account, the agreed scope and the milestones', async () => {
    service.getDispute.mockResolvedValue(dispute());
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Tutor for CSCI 2110' })).toBeInTheDocument();
    expect(service.getDispute).toHaveBeenCalledWith('5');
    expect(screen.getByText('Poster: Sarah Chen · sarah@dal.ca')).toBeInTheDocument();
    expect(screen.getByText('Applicant: John Doe · john@dal.ca')).toBeInTheDocument();
    expect(screen.getByText('$20.00 held')).toBeInTheDocument();
    expect(screen.getByText('The work delivered was not what we agreed.')).toBeInTheDocument();
    expect(screen.getByText('I delivered everything in the scope.')).toBeInTheDocument();
    expect(screen.getByText('Weekly tutoring for 4 weeks')).toBeInTheDocument();
    expect(screen.getByText('Week 1 tutoring')).toBeInTheDocument();
    expect(screen.getByText('Week 2 tutoring')).toBeInTheDocument();
  });

  it('AC2: releases the payment to the applicant with a note', async () => {
    service.getDispute.mockResolvedValue(dispute());
    service.resolveDispute.mockResolvedValue(decided('RELEASE'));
    renderPage();

    await decide('Release to applicant', 'Release payment');

    expect(service.resolveDispute).toHaveBeenCalledWith(5, 'RELEASE', NOTE);
    expect(await screen.findByText('Decided: payment released to John Doe')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Release to applicant' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Refund to poster' })).toBeNull();
  });

  it('AC2: refunds the payment to the poster with a note', async () => {
    service.getDispute.mockResolvedValue(dispute());
    service.resolveDispute.mockResolvedValue(decided('REFUND'));
    renderPage();

    await decide('Refund to poster', 'Refund payment');

    expect(service.resolveDispute).toHaveBeenCalledWith(5, 'REFUND', NOTE);
    expect(await screen.findByText('Decided: payment refunded to Sarah Chen')).toBeInTheDocument();
  });

  it('cannot release while the applicant has no payout details, but can refund', async () => {
    service.getDispute.mockResolvedValue(dispute({ applicantHasPayoutDetails: false }));
    renderPage();

    expect(await screen.findByRole('button', { name: 'Release to applicant' })).toBeDisabled();
    expect(screen.getByText(
      'John Doe has not set up payout details yet, so the payment cannot be released to them until they do.',
    )).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refund to poster' })).toBeEnabled();
  });

  it('shows a refused decision in the dialog and keeps the dispute open', async () => {
    service.getDispute.mockResolvedValue(dispute());
    service.resolveDispute.mockRejectedValue(apiError(409, 'This dispute has already been decided.'));
    renderPage();

    await decide('Refund to poster', 'Refund payment');

    expect(await within(screen.getByRole('dialog')).findByText('This dispute has already been decided.'))
      .toBeInTheDocument();
    // The open dialog hides the page behind it from the accessibility tree.
    expect(screen.getByRole('button', { name: 'Release to applicant', hidden: true })).toBeInTheDocument();
  });

  it('a decided dispute shows the outcome, note and who decided, with no decision buttons', async () => {
    service.getDispute.mockResolvedValue(decided('RELEASE'));
    renderPage();

    expect(await screen.findByText('Decided: payment released to John Doe')).toBeInTheDocument();
    expect(screen.getByText(NOTE)).toBeInTheDocument();
    expect(screen.getByText(/Decided by Priya Admin/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Release to applicant' })).toBeNull();
  });

  it('reports a dispute that cannot be loaded', async () => {
    service.getDispute.mockRejectedValue(apiError(404, 'Dispute not found for booking with id: 5'));
    renderPage();

    expect(await screen.findByText('Dispute not found for booking with id: 5')).toBeInTheDocument();
  });

  it('goes back to the disputes list', async () => {
    service.getDispute.mockResolvedValue(dispute());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Back to disputes' }));

    expect(await screen.findByText('Current route: /admin/disputes')).toBeInTheDocument();
  });
});
