import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyPostingsPage from './MyPostingsPage';
import { postingService } from '../services/postingService';
import { projectService } from '../services/projectService';
import type { MyPosting, ProjectSummary } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/postingService', () => ({
  postingService: { getMyPostings: vi.fn(), closePosting: vi.fn() },
}));

vi.mock('../services/projectService', () => ({
  projectService: { getMyProjects: vi.fn() },
}));

const postings = vi.mocked(postingService);
const projects = vi.mocked(projectService);

function posting(id: number, title: string, status: MyPosting['status'] = 'FILLED'): MyPosting {
  return {
    id,
    title,
    skillNeeded: 'Java',
    domain: 'Tutoring',
    timeCommitment: '3 hrs/week',
    commitmentType: 'PART_TIME',
    compensation: 20,
    status,
    createdAt: new Date().toISOString(),
    applicantCount: 2,
    toReviewCount: 0,
  };
}

function project(applicationId: number, postingId: number, viewerRole: ProjectSummary['viewerRole']): ProjectSummary {
  return {
    applicationId,
    postingId,
    postingTitle: 'Any',
    viewerRole,
    otherPersonName: 'John Doe',
    status: 'IN_PROGRESS',
    nextDueDate: '2026-12-20',
  };
}

function Location() {
  return <span data-testid="location">{useLocation().pathname}</span>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/my-postings']}>
      <Routes>
        <Route path="/my-postings" element={<MyPostingsPage />} />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function cardFor(title: string) {
  const heading = await screen.findByText(title);
  return heading.closest('.MuiCard-root') as HTMLElement;
}

// US-37 AC3: a posting with a booking links to its project
describe('MyPostingsPage project link', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('links a posting with a booking to its project', async () => {
    postings.getMyPostings.mockResolvedValue([posting(10, 'Tutor for CSCI 2110'), posting(11, 'Open job', 'OPEN')]);
    projects.getMyProjects.mockResolvedValue([project(5, 10, 'POSTER'), project(6, 11, 'APPLICANT')]);

    renderPage();
    const tutoring = await cardFor('Tutor for CSCI 2110');
    expect(within(await cardFor('Open job')).queryByRole('link', { name: /Open project/ })).toBeNull();
    await userEvent.click(within(tutoring).getByRole('link', { name: 'Open project with John Doe' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/applications/5/project');
  });

  it('still lists the postings when the projects cannot be loaded', async () => {
    postings.getMyPostings.mockResolvedValue([posting(10, 'Tutor for CSCI 2110')]);
    projects.getMyProjects.mockRejectedValue(new Error('network'));

    renderPage();

    const card = await cardFor('Tutor for CSCI 2110');
    expect(within(card).getByRole('link', { name: 'View applicants' })).toBeInTheDocument();
    expect(within(card).queryByRole('link', { name: /Open project/ })).toBeNull();
  });
});
