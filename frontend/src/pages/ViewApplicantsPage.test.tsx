import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ApplicantsPage from './ViewApplicantsPage';
import { applicationService } from '../services/applicationService';
import type { Application } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/applicationService', () => ({
  applicationService: {
    getPostingApplications: vi.fn(),
    acceptApplication: vi.fn(),
    declineApplication: vi.fn(),
  },
}));

const service = vi.mocked(applicationService);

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
    ...overrides,
  };
}

/** Shows where the Message button took the poster. */
function CurrentPath() {
  return <p>Now at {useLocation().pathname}</p>;
}

function renderPage() {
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
