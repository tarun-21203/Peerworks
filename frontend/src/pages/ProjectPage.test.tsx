import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectPage from './ProjectPage';
import { projectService } from '../services/projectService';
import type { Booking, Project } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/projectService', () => ({
  projectService: {
    getProject: vi.fn(),
    proposeBooking: vi.fn(),
    confirmBooking: vi.fn(),
    declineBooking: vi.fn(),
  },
}));

const service = vi.mocked(projectService);

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 5,
    scope: 'Weekly tutoring for 4 weeks',
    dueDate: '2026-12-20',
    amount: 120,
    status: 'PROPOSED',
    createdAt: new Date().toISOString(),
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
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: '2026-12-20' } });
    await user.click(screen.getByLabelText('Pay through PeerWork'));
    await user.type(screen.getByLabelText('Agreed amount ($)'), '120');
    await user.click(screen.getByRole('button', { name: 'Send booking' }));

    expect(service.proposeBooking).toHaveBeenCalledWith('7', {
      scope: 'Weekly tutoring for 4 weeks',
      dueDate: '2026-12-20',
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
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: '2026-12-01' } });
    expect(screen.queryByLabelText('Agreed amount ($)')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Send booking' }));

    expect(service.proposeBooking).toHaveBeenCalledWith('7', { scope: 'Design a poster', dueDate: '2026-12-01' });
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
