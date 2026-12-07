import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectPage from './ProjectPage';
import { projectService } from '../services/projectService';
import type { Booking, Milestone, Project } from '../types';
import { localIsoDate } from '../utils/formatters';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/projectService', () => ({
  projectService: {
    getProject: vi.fn(),
    proposeBooking: vi.fn(),
    confirmBooking: vi.fn(),
    declineBooking: vi.fn(),
    addMilestone: vi.fn(),
    updateMilestone: vi.fn(),
    deleteMilestone: vi.fn(),
    markMilestoneDone: vi.fn(),
    raiseDispute: vi.fn(),
    respondToDispute: vi.fn(),
    requestCancellation: vi.fn(),
    agreeToCancellation: vi.fn(),
    declineCancellation: vi.fn(),
    confirmMilestone: vi.fn(),
    sendBackMilestone: vi.fn(),
    completeProject: vi.fn(),
  },
}));

const service = vi.mocked(projectService);

/** A calendar day counted from today, so the tests do not expire as the real date moves on. */
function inDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localIsoDate(date);
}

const IN_A_WEEK = inDays(7);
const IN_TWO_WEEKS = inDays(14);

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 5,
    scope: 'Weekly tutoring for 4 weeks',
    dueDate: '2026-12-20',
    amount: 120,
    status: 'PROPOSED',
    createdAt: new Date().toISOString(),
    disputeReason: null,
    disputeRaisedByRole: null,
    disputeRaisedAt: null,
    disputeResponse: null,
    disputeRespondedByRole: null,
    disputeRespondedAt: null,
    disputeOutcome: null,
    disputeDecisionNote: null,
    disputeDecidedAt: null,
    ...overrides,
  };
}

function project(overrides: Partial<Project> = {}): Project {
  return {
    applicationId: 7,
    postingId: 3,
    postingTitle: 'Tutor for CSCI 2110',
    posterName: 'Sarah Chen',
    applicantName: 'John Doe',
    viewerRole: 'POSTER',
    status: 'AWAITING_BOOKING',
    booking: null,
    milestones: [],
    cancellation: null,
    ...overrides,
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

/**
 * The scope box grows with its text, and re-measuring on every keystroke is slow in jsdom
 * (it timed out on the CI runner), so the scope is pasted as one input event.
 */
async function enterScope(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(await screen.findByLabelText('Agreed scope'));
  await user.paste(text);
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/applications/7/project']}>
      <Routes>
        <Route path="/applications/:applicationId/project" element={<ProjectPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProjectPage booking (US-32)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('AC1: the poster sends a booking with the agreed amount', async () => {
    service.getProject.mockResolvedValue(project());
    service.proposeBooking.mockResolvedValue(booking());
    const user = userEvent.setup();
    renderPage();

    await enterScope(user, 'Weekly tutoring for 4 weeks');
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: IN_TWO_WEEKS } });
    await user.click(screen.getByLabelText('Pay through PeerWork'));
    await user.type(screen.getByLabelText('Agreed amount ($)'), '120');
    await user.click(screen.getByRole('button', { name: 'Send booking' }));

    expect(service.proposeBooking).toHaveBeenCalledWith('7', {
      scope: 'Weekly tutoring for 4 weeks',
      dueDate: IN_TWO_WEEKS,
      amount: 120,
    });
    expect(await screen.findByText('Waiting for John Doe to confirm')).toBeInTheDocument();
  });

  it('AC1: without paying through PeerWork no amount is sent', async () => {
    service.getProject.mockResolvedValue(project());
    service.proposeBooking.mockResolvedValue(booking({ amount: null }));
    const user = userEvent.setup();
    renderPage();

    await enterScope(user, 'Design a poster');
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: IN_A_WEEK } });
    expect(screen.queryByLabelText('Agreed amount ($)')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Send booking' }));

    expect(service.proposeBooking).toHaveBeenCalledWith('7', { scope: 'Design a poster', dueDate: IN_A_WEEK });
  });

  it('names the missing details and sends nothing', async () => {
    service.getProject.mockResolvedValue(project());
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Send booking' }));

    expect(screen.getByText('Scope is required')).toBeInTheDocument();
    expect(screen.getByText('Due date is required')).toBeInTheDocument();
    expect(service.proposeBooking).not.toHaveBeenCalled();
  });

  // The server refuses a past date; the form says so instead of sending it.
  it('refuses a due date in the past', async () => {
    service.getProject.mockResolvedValue(project());
    const user = userEvent.setup();
    renderPage();

    await enterScope(user, 'Design a poster');
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: inDays(-1) } });
    await user.click(screen.getByRole('button', { name: 'Send booking' }));

    expect(screen.getByText('Due date cannot be in the past')).toBeInTheDocument();
    expect(service.proposeBooking).not.toHaveBeenCalled();
  });

  it('takes only dollars and cents for the agreed amount', async () => {
    service.getProject.mockResolvedValue(project());
    const user = userEvent.setup();
    renderPage();

    await enterScope(user, 'Design a poster');
    await user.click(screen.getByLabelText('Pay through PeerWork'));
    await user.type(screen.getByLabelText('Agreed amount ($)'), 'x120.555');

    expect(screen.getByLabelText('Agreed amount ($)')).toHaveValue('120.55');
  });

  it('AC2: the applicant confirms and the project is in progress', async () => {
    service.getProject.mockResolvedValue(
      project({ viewerRole: 'APPLICANT', status: 'BOOKING_PROPOSED', booking: booking() }),
    );
    service.confirmBooking.mockResolvedValue(booking({ status: 'CONFIRMED' }));
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Weekly tutoring for 4 weeks')).toBeInTheDocument();
    expect(screen.getByText('$120.00')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(service.confirmBooking).toHaveBeenCalledWith(5);
    expect(await screen.findByText('In progress')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm booking' })).toBeNull();
  });

  it('AC3: the applicant declines and the poster can send a new one', async () => {
    service.getProject.mockResolvedValue(
      project({ viewerRole: 'APPLICANT', status: 'BOOKING_PROPOSED', booking: booking() }),
    );
    service.declineBooking.mockResolvedValue(booking({ status: 'DECLINED' }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Decline' }));

    expect(service.declineBooking).toHaveBeenCalledWith(5);
    expect(await screen.findByText('You declined this booking. Sarah Chen can send a new one.')).toBeInTheDocument();
  });

  it('shows the poster that the last booking was declined, with the form to send a new one', async () => {
    service.getProject.mockResolvedValue(project({ booking: booking({ status: 'DECLINED' }) }));
    renderPage();

    expect(await screen.findByText('John Doe declined the last booking. Send a new one below.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send booking' })).toBeInTheDocument();
  });

  it('the poster does not answer their own booking', async () => {
    service.getProject.mockResolvedValue(project({ status: 'BOOKING_PROPOSED', booking: booking() }));
    renderPage();

    expect(await screen.findByText('Waiting for John Doe to confirm')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm booking' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send booking' })).toBeNull();
  });

  it('says so when the viewer has no access to the project', async () => {
    service.getProject.mockRejectedValue(
      apiError(403, { message: 'Only the poster and the accepted applicant can do this on the project.' }),
    );
    renderPage();

    expect(
      await screen.findByText('Only the poster and the accepted applicant can do this on the project.'),
    ).toBeInTheDocument();
  });
});

function milestone(overrides: Partial<Milestone> = {}): Milestone {
  return { id: 11, title: 'Week 1 lesson plan', dueDate: IN_A_WEEK, status: 'TO_DO', ...overrides };
}

function inProgress(milestones: Milestone[]): Project {
  return project({ status: 'IN_PROGRESS', booking: booking({ status: 'CONFIRMED' }), milestones });
}

describe('ProjectPage milestones (US-33)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('AC1: lists the milestones for both of us as to do', async () => {
    service.getProject.mockResolvedValue(
      inProgress([milestone(), milestone({ id: 12, title: 'Week 2 practice problems', dueDate: IN_TWO_WEEKS })]),
    );
    renderPage();

    const list = await screen.findByRole('list', { name: 'Milestones' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText('Week 1 lesson plan')).toBeInTheDocument();
    expect(within(list).getAllByText('To do')).toHaveLength(2);
  });

  it('AC1: adding a milestone puts it on the project', async () => {
    service.getProject.mockResolvedValue(inProgress([]));
    service.addMilestone.mockResolvedValue(milestone({ id: 13, title: 'Final review', dueDate: IN_TWO_WEEKS }));
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText('Milestone title'), 'Final review');
    fireEvent.change(screen.getByLabelText('Milestone due date'), { target: { value: IN_TWO_WEEKS } });
    await user.click(screen.getByRole('button', { name: 'Add milestone' }));

    expect(service.addMilestone).toHaveBeenCalledWith('7', { title: 'Final review', dueDate: IN_TWO_WEEKS });
    const list = await screen.findByRole('list', { name: 'Milestones' });
    expect(within(list).getByText('Final review')).toBeInTheDocument();
    expect(screen.getByLabelText('Milestone title')).toHaveValue('');
  });

  it('AC2: a milestone without a title or due date is not saved and the missing items are named', async () => {
    service.getProject.mockResolvedValue(inProgress([]));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Add milestone' }));

    expect(screen.getByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Due date is required')).toBeInTheDocument();
    expect(service.addMilestone).not.toHaveBeenCalled();
  });

  it('refuses a milestone dated in the past', async () => {
    service.getProject.mockResolvedValue(inProgress([]));
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText('Milestone title'), 'Final review');
    fireEvent.change(screen.getByLabelText('Milestone due date'), { target: { value: inDays(-3) } });
    await user.click(screen.getByRole('button', { name: 'Add milestone' }));

    expect(screen.getByText('Due date cannot be in the past')).toBeInTheDocument();
    expect(service.addMilestone).not.toHaveBeenCalled();
  });

  it('the milestone date pickers start at today, as the server rejects past dates', async () => {
    service.getProject.mockResolvedValue(inProgress([milestone()]));
    const user = userEvent.setup();
    renderPage();
    const today = localIsoDate(new Date());

    expect(await screen.findByLabelText('Milestone due date')).toHaveAttribute('min', today);
    await user.click(screen.getByRole('button', { name: 'Edit Week 1 lesson plan' }));
    expect(screen.getByLabelText('Edit due date')).toHaveAttribute('min', today);
  });

  it('AC3: editing a milestone shows the change', async () => {
    service.getProject.mockResolvedValue(inProgress([milestone()]));
    service.updateMilestone.mockResolvedValue(milestone({ title: 'Week 1 notes' }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Edit Week 1 lesson plan' }));
    const title = screen.getByLabelText('Edit title');
    await user.clear(title);
    await user.type(title, 'Week 1 notes');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(service.updateMilestone).toHaveBeenCalledWith(11, { title: 'Week 1 notes', dueDate: IN_A_WEEK });
    expect(await screen.findByText('Week 1 notes')).toBeInTheDocument();
    expect(screen.queryByText('Week 1 lesson plan')).toBeNull();
  });

  it('AC3: removing a milestone takes it off the project', async () => {
    service.getProject.mockResolvedValue(inProgress([milestone()]));
    service.deleteMilestone.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Remove Week 1 lesson plan' }));

    expect(service.deleteMilestone).toHaveBeenCalledWith(11);
    expect(await screen.findByText('No milestones yet.')).toBeInTheDocument();
  });

  it('milestones wait until the booking is confirmed', async () => {
    service.getProject.mockResolvedValue(project({ status: 'BOOKING_PROPOSED', booking: booking() }));
    renderPage();

    expect(await screen.findByText('Milestones can be added once the booking is confirmed.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add milestone' })).toBeNull();
  });
});

describe('ProjectPage mark a milestone done (US-34)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('AC1: the accepted applicant marks a milestone done and it awaits confirmation', async () => {
    service.getProject.mockResolvedValue({ ...inProgress([milestone()]), viewerRole: 'APPLICANT' });
    service.markMilestoneDone.mockResolvedValue(milestone({ status: 'AWAITING_CONFIRMATION' }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Mark Week 1 lesson plan done' }));

    expect(service.markMilestoneDone).toHaveBeenCalledWith(11);
    const list = await screen.findByRole('list', { name: 'Milestones' });
    expect(await within(list).findByText('Awaiting confirmation')).toBeInTheDocument();
    expect(within(list).queryByRole('button', { name: /Mark .* done/ })).toBeNull();
    expect(within(list).queryByRole('button', { name: 'Edit Week 1 lesson plan' })).toBeNull();
  });

  it('AC2: the poster cannot mark a milestone done', async () => {
    service.getProject.mockResolvedValue(inProgress([milestone()]));
    renderPage();

    expect(await screen.findByText('Week 1 lesson plan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark Week 1 lesson plan done' })).toBeNull();
  });

  it('a milestone awaiting confirmation can no longer be changed', async () => {
    service.getProject.mockResolvedValue(inProgress([milestone({ status: 'AWAITING_CONFIRMATION' })]));
    renderPage();

    const list = await screen.findByRole('list', { name: 'Milestones' });
    expect(within(list).getByText('Awaiting confirmation')).toBeInTheDocument();
    expect(within(list).queryByRole('button', { name: 'Edit Week 1 lesson plan' })).toBeNull();
    expect(within(list).queryByRole('button', { name: 'Remove Week 1 lesson plan' })).toBeNull();
  });

  it('says so when marking done fails', async () => {
    service.getProject.mockResolvedValue({ ...inProgress([milestone()]), viewerRole: 'APPLICANT' });
    service.markMilestoneDone.mockRejectedValue(apiError(409, { message: 'This milestone is already marked done.' }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Mark Week 1 lesson plan done' }));

    expect(await screen.findByText('This milestone is already marked done.')).toBeInTheDocument();
  });
});

describe('ProjectPage dispute (US-42)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  function disputed(overrides: Partial<Project> = {}): Project {
    return project({
      status: 'IN_DISPUTE',
      booking: booking({
        status: 'IN_DISPUTE',
        disputeReason: 'The work delivered was not what we agreed.',
        disputeRaisedByRole: 'POSTER',
      }),
      ...overrides,
    });
  }

  it('AC1: the poster raises a dispute on a confirmed booking', async () => {
    service.getProject.mockResolvedValue(inProgress([]));
    service.raiseDispute.mockResolvedValue(
      booking({
        status: 'IN_DISPUTE',
        disputeReason: 'The work delivered was not what we agreed.',
        disputeRaisedByRole: 'POSTER',
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Raise a dispute' }));
    await user.type(await screen.findByLabelText('Reason for the dispute'), 'The work delivered was not what we agreed.');
    await user.click(screen.getByRole('button', { name: 'Raise dispute' }));

    expect(service.raiseDispute).toHaveBeenCalledWith(5, {
      reason: 'The work delivered was not what we agreed.',
    });
    expect(await screen.findByText('In dispute')).toBeInTheDocument();
    expect(screen.getByText('The work delivered was not what we agreed.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Raise a dispute' })).toBeNull();
  });

  it('AC1: the applicant can raise a dispute too', async () => {
    service.getProject.mockResolvedValue({ ...inProgress([]), viewerRole: 'APPLICANT' });
    service.raiseDispute.mockResolvedValue(
      booking({
        status: 'IN_DISPUTE',
        disputeReason: 'The poster has not answered my messages.',
        disputeRaisedByRole: 'APPLICANT',
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Raise a dispute' }));
    await user.type(await screen.findByLabelText('Reason for the dispute'), 'The poster has not answered my messages.');
    await user.click(screen.getByRole('button', { name: 'Raise dispute' }));

    expect(service.raiseDispute).toHaveBeenCalledWith(5, {
      reason: 'The poster has not answered my messages.',
    });
    expect(await screen.findByText('In dispute')).toBeInTheDocument();
  });

  it('a dispute without a reason is not sent', async () => {
    service.getProject.mockResolvedValue(inProgress([]));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Raise a dispute' }));
    await user.click(screen.getByRole('button', { name: 'Raise dispute' }));

    expect(screen.getByText('Reason is required')).toBeInTheDocument();
    expect(service.raiseDispute).not.toHaveBeenCalled();
  });

  it('says so when the dispute cannot be raised', async () => {
    service.getProject.mockResolvedValue(inProgress([]));
    service.raiseDispute.mockRejectedValue(
      apiError(409, { message: 'A dispute can only be raised on a held payment.' }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Raise a dispute' }));
    await user.type(await screen.findByLabelText('Reason for the dispute'), 'Something is wrong.');
    await user.click(screen.getByRole('button', { name: 'Raise dispute' }));

    expect(await screen.findByText('A dispute can only be raised on a held payment.')).toBeInTheDocument();
  });

  it('AC2: the other side sees the reason and can add their own account', async () => {
    service.getProject.mockResolvedValue({ ...disputed(), viewerRole: 'APPLICANT' });
    service.respondToDispute.mockResolvedValue(
      booking({
        status: 'IN_DISPUTE',
        disputeReason: 'The work delivered was not what we agreed.',
        disputeRaisedByRole: 'POSTER',
        disputeResponse: 'The work matches the scope; the delay was the review step.',
        disputeRespondedByRole: 'APPLICANT',
      }),
    );
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('In dispute')).toBeInTheDocument();
    expect(screen.getByText('The work delivered was not what we agreed.')).toBeInTheDocument();
    await user.type(await screen.findByLabelText('Your account'), 'The work matches the scope; the delay was the review step.');
    await user.click(screen.getByRole('button', { name: 'Add your account' }));

    expect(service.respondToDispute).toHaveBeenCalledWith(5, {
      response: 'The work matches the scope; the delay was the review step.',
    });
    expect(
      await screen.findByText('The work matches the scope; the delay was the review step.'),
    ).toBeInTheDocument();
  });

  it('AC2: the side that raised it sees the reason but no response box', async () => {
    service.getProject.mockResolvedValue(disputed());
    renderPage();

    expect(await screen.findByText('The work delivered was not what we agreed.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Your account')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add your account' })).toBeNull();
  });

  it('AC2: a response already given is shown and the box is gone', async () => {
    service.getProject.mockResolvedValue({
      ...disputed({ viewerRole: 'APPLICANT' }),
      booking: booking({
        status: 'IN_DISPUTE',
        disputeReason: 'The work delivered was not what we agreed.',
        disputeRaisedByRole: 'POSTER',
        disputeResponse: 'The work matches the scope.',
        disputeRespondedByRole: 'APPLICANT',
      }),
    });
    renderPage();

    expect(await screen.findByText('The work matches the scope.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Your account')).toBeNull();
  });

  it('no dispute action before the booking is confirmed', async () => {
    service.getProject.mockResolvedValue(project({ status: 'BOOKING_PROPOSED', booking: booking() }));
    renderPage();

    await screen.findByText('Weekly tutoring for 4 weeks');
    expect(screen.queryByRole('button', { name: 'Raise a dispute' })).toBeNull();
  });
});

describe('ProjectPage dispute decision (US-47)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  function decided(outcome: 'RELEASE' | 'REFUND', viewerRole: 'POSTER' | 'APPLICANT'): Project {
    const status = outcome === 'RELEASE' ? 'COMPLETED' : 'CANCELLED';
    return project({
      viewerRole,
      status,
      booking: booking({
        status,
        disputeReason: 'The work delivered was not what we agreed.',
        disputeRaisedByRole: 'POSTER',
        disputeOutcome: outcome,
        disputeDecisionNote: 'The delivered work matches the agreed scope.',
        disputeDecidedAt: new Date().toISOString(),
      }),
    });
  }

  it('AC3: the applicant sees the payment was released to them, with the note', async () => {
    service.getProject.mockResolvedValue(decided('RELEASE', 'APPLICANT'));
    renderPage();

    const decision = await screen.findByRole('region', { name: 'Dispute decision' });
    expect(within(decision).getByText('An administrator decided this dispute. The payment was released to you.'))
      .toBeInTheDocument();
    expect(within(decision).getByText('The delivered work matches the agreed scope.')).toBeInTheDocument();
    expect(within(decision).getByText('The work delivered was not what we agreed.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Raise a dispute' })).toBeNull();
  });

  it('AC3: the poster sees the payment was released to the applicant', async () => {
    service.getProject.mockResolvedValue(decided('RELEASE', 'POSTER'));
    renderPage();

    const decision = await screen.findByRole('region', { name: 'Dispute decision' });
    expect(within(decision).getByText('An administrator decided this dispute. The payment was released to John Doe.'))
      .toBeInTheDocument();
  });

  it('AC3: a refund tells the poster it came back to them and the applicant who got it', async () => {
    service.getProject.mockResolvedValue(decided('REFUND', 'POSTER'));
    renderPage();
    const forPoster = await screen.findByRole('region', { name: 'Dispute decision' });
    expect(within(forPoster).getByText('An administrator decided this dispute. The payment was refunded to you.'))
      .toBeInTheDocument();
  });

  it('AC3: the applicant sees a refund went to the poster', async () => {
    service.getProject.mockResolvedValue(decided('REFUND', 'APPLICANT'));
    renderPage();
    const forApplicant = await screen.findByRole('region', { name: 'Dispute decision' });
    expect(within(forApplicant).getByText('An administrator decided this dispute. The payment was refunded to Sarah Chen.'))
      .toBeInTheDocument();
  });

  it('no decision is shown while the dispute is still open', async () => {
    service.getProject.mockResolvedValue(project({
      status: 'IN_DISPUTE',
      booking: booking({ status: 'IN_DISPUTE', disputeReason: 'Late work.', disputeRaisedByRole: 'POSTER' }),
    }));
    renderPage();

    await screen.findByText('Late work.');
    expect(screen.queryByRole('region', { name: 'Dispute decision' })).toBeNull();
  });
});

describe('ProjectPage cancellation (US-38)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const inProgress = (overrides: Partial<Project> = {}) =>
    project({ status: 'IN_PROGRESS', booking: booking({ status: 'CONFIRMED' }), ...overrides });

  const requestedBy = (role: 'POSTER' | 'APPLICANT', reason = 'My course schedule changed.') => ({
    requestedBy: role,
    reason,
    requestedAt: new Date().toISOString(),
  });

  it('AC1: either person asks to cancel with a short reason', async () => {
    service.getProject.mockResolvedValue(inProgress());
    service.requestCancellation.mockResolvedValue(inProgress({ cancellation: requestedBy('POSTER') }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Cancel project' }));
    await user.type(screen.getByLabelText('Reason for cancelling'), 'My course schedule changed.');
    await user.click(screen.getByRole('button', { name: 'Send request' }));

    expect(service.requestCancellation).toHaveBeenCalledWith('7', 'My course schedule changed.');
    expect(await screen.findByText('You asked to cancel. Waiting for John Doe to answer.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel project' })).not.toBeInTheDocument();
  });

  it('AC1: a reason is required before the request is sent', async () => {
    service.getProject.mockResolvedValue(inProgress());
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Cancel project' }));
    await user.click(screen.getByRole('button', { name: 'Send request' }));

    expect(screen.getByText('Give a short reason')).toBeInTheDocument();
    expect(service.requestCancellation).not.toHaveBeenCalled();
  });

  it('AC2: the other person sees the reason and agrees, and the project is cancelled', async () => {
    service.getProject.mockResolvedValue(inProgress({ viewerRole: 'APPLICANT', cancellation: requestedBy('POSTER') }));
    service.agreeToCancellation.mockResolvedValue(
      inProgress({ viewerRole: 'APPLICANT', status: 'CANCELLED', booking: booking({ status: 'CANCELLED' }) }),
    );
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Sarah Chen asked to cancel this project.')).toBeInTheDocument();
    expect(screen.getByText('My course schedule changed.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agree to cancel' }));

    expect(service.agreeToCancellation).toHaveBeenCalledWith('7');
    expect(await screen.findByText(/This project was cancelled/)).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel project' })).not.toBeInTheDocument();
  });

  it('the other person can keep the project going instead', async () => {
    service.getProject.mockResolvedValue(inProgress({ cancellation: requestedBy('APPLICANT') }));
    service.declineCancellation.mockResolvedValue(inProgress());
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Keep project going' }));

    expect(service.declineCancellation).toHaveBeenCalledWith('7');
    expect(await screen.findByRole('button', { name: 'Cancel project' })).toBeInTheDocument();
    expect(screen.queryByText('John Doe asked to cancel this project.')).not.toBeInTheDocument();
  });

  it('AC3: a completed project has no cancel option', async () => {
    service.getProject.mockResolvedValue(
      project({ status: 'COMPLETED', booking: booking({ status: 'COMPLETED' }) }),
    );
    renderPage();

    expect(await screen.findByText('Completed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel project' })).not.toBeInTheDocument();
  });

  it('there is nothing to cancel before the booking is confirmed', async () => {
    service.getProject.mockResolvedValue(project({ status: 'BOOKING_PROPOSED', booking: booking() }));
    renderPage();

    expect(await screen.findByText('Waiting for John Doe to confirm')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel project' })).not.toBeInTheDocument();
  });

  it('a cancelled project still lists its milestones, with no way to change them', async () => {
    service.getProject.mockResolvedValue(
      project({
        status: 'CANCELLED',
        booking: booking({ status: 'CANCELLED' }),
        milestones: [{ id: 11, title: 'Week 1 lesson plan', dueDate: '2026-12-01', status: 'TO_DO' }],
      }),
    );
    renderPage();

    expect(await screen.findByText('Week 1 lesson plan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Milestone title')).not.toBeInTheDocument();
  });
});

describe('ProjectPage confirm or send back a milestone (US-35)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const awaiting = () => inProgress([milestone({ status: 'AWAITING_CONFIRMATION' })]);

  it('AC1: the poster confirms a finished milestone and it is complete', async () => {
    service.getProject.mockResolvedValue(awaiting());
    service.confirmMilestone.mockResolvedValue(milestone({ status: 'COMPLETE' }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Confirm Week 1 lesson plan' }));

    expect(service.confirmMilestone).toHaveBeenCalledWith(11);
    const list = await screen.findByRole('list', { name: 'Milestones' });
    expect(await within(list).findByText('Complete')).toBeInTheDocument();
    expect(within(list).queryByRole('button', { name: 'Confirm Week 1 lesson plan' })).toBeNull();
    expect(within(list).queryByRole('button', { name: 'Edit Week 1 lesson plan' })).toBeNull();
  });

  it('AC2: the poster sends a milestone back with a note', async () => {
    service.getProject.mockResolvedValue(awaiting());
    service.sendBackMilestone.mockResolvedValue(
      milestone({ status: 'TO_DO', sendBackNote: 'Please add worked examples.' }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Send back Week 1 lesson plan' }));
    await user.type(screen.getByLabelText('Note for the applicant'), 'Please add worked examples.');
    await user.click(screen.getByRole('button', { name: 'Send back' }));

    expect(service.sendBackMilestone).toHaveBeenCalledWith(11, 'Please add worked examples.');
    const list = await screen.findByRole('list', { name: 'Milestones' });
    expect(await within(list).findByText('To do')).toBeInTheDocument();
    expect(within(list).getByText('Sent back: Please add worked examples.')).toBeInTheDocument();
  });

  it('AC2: sending back needs a note and sends nothing without one', async () => {
    service.getProject.mockResolvedValue(awaiting());
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Send back Week 1 lesson plan' }));
    await user.click(screen.getByRole('button', { name: 'Send back' }));

    expect(await screen.findByText('Note is required')).toBeInTheDocument();
    expect(service.sendBackMilestone).not.toHaveBeenCalled();
  });

  it('AC2: the applicant reads the note on a milestone that was sent back', async () => {
    service.getProject.mockResolvedValue({
      ...inProgress([milestone({ sendBackNote: 'Please add worked examples.' })]),
      viewerRole: 'APPLICANT',
    });
    renderPage();

    expect(await screen.findByText('Sent back: Please add worked examples.')).toBeInTheDocument();
  });

  it('AC3: the applicant cannot confirm or send back', async () => {
    service.getProject.mockResolvedValue({ ...awaiting(), viewerRole: 'APPLICANT' });
    renderPage();

    expect(await screen.findByText('Week 1 lesson plan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm Week 1 lesson plan' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send back Week 1 lesson plan' })).toBeNull();
  });

  it('says so when confirming fails', async () => {
    service.getProject.mockResolvedValue(awaiting());
    service.confirmMilestone.mockRejectedValue(
      apiError(409, { message: 'Only a milestone that is awaiting confirmation can be checked.' }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Confirm Week 1 lesson plan' }));

    expect(await screen.findByText('Only a milestone that is awaiting confirmation can be checked.')).toBeInTheDocument();
  });
});

describe('ProjectPage closed project milestones (US-35 with US-38)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('a confirmed milestone still reads Complete once the project is closed', async () => {
    service.getProject.mockResolvedValue(
      project({
        status: 'CANCELLED',
        booking: booking({ status: 'CANCELLED' }),
        milestones: [
          milestone({ id: 11, title: 'Week 1 lesson plan', status: 'COMPLETE' }),
          milestone({ id: 12, title: 'Week 2 lesson plan', status: 'TO_DO' }),
        ],
      }),
    );
    renderPage();

    const list = await screen.findByRole('list', { name: 'Milestones' });
    const items = within(list).getAllByRole('listitem');
    expect(within(items[0]).getByText(/Complete/)).toBeInTheDocument();
    expect(within(items[0]).queryByText(/To do/)).toBeNull();
    expect(within(items[1]).getByText(/To do/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Confirm|Send back/ })).toBeNull();
  });
});

describe('ProjectPage complete a project (US-36)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const completed = (milestones: Milestone[]) =>
    project({ status: 'COMPLETED', booking: booking({ status: 'COMPLETED' }), milestones });

  it('AC1: the poster marks the project complete and it shows as completed', async () => {
    const done = [milestone({ status: 'COMPLETE' })];
    service.getProject.mockResolvedValue(inProgress(done));
    service.completeProject.mockResolvedValue(completed(done));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Mark project complete' }));

    expect(service.completeProject).toHaveBeenCalledWith('7');
    expect(await screen.findByText('This project is complete.')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark project complete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel project' })).not.toBeInTheDocument();
  });

  it('AC2: open milestones are named when the project cannot be completed yet', async () => {
    service.getProject.mockResolvedValue(
      inProgress([milestone({ id: 11, title: 'Week 1 lesson plan', status: 'COMPLETE' }), milestone({ id: 12, title: 'Week 2 quiz' })]),
    );
    service.completeProject.mockRejectedValue(
      apiError(409, { message: 'These milestones are not complete yet: Week 2 quiz.' }),
    );
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Still open: Week 2 quiz')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark project complete' }));

    expect(await screen.findByText('These milestones are not complete yet: Week 2 quiz.')).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
  });

  it('only the poster can mark the project complete', async () => {
    service.getProject.mockResolvedValue({ ...inProgress([]), viewerRole: 'APPLICANT' });
    renderPage();

    await screen.findByText('Project with Sarah Chen');
    expect(screen.queryByRole('button', { name: 'Mark project complete' })).not.toBeInTheDocument();
  });

  it('AC3: a completed project shows its milestones as they were, with no actions', async () => {
    service.getProject.mockResolvedValue(completed([milestone({ status: 'COMPLETE' })]));
    renderPage();

    expect(await screen.findByText('This project is complete.')).toBeInTheDocument();
    expect(screen.getByText(/Complete$/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add milestone' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark done' })).not.toBeInTheDocument();
  });
});
