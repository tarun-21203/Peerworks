import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyProjectsPage from './MyProjectsPage';
import { projectService } from '../services/projectService';
import type { ProjectSummary } from '../types';
import { formatCalendarDate } from '../utils/formatters';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/projectService', () => ({
  projectService: { getMyProjects: vi.fn() },
}));

const service = vi.mocked(projectService);

function summary(overrides: Partial<ProjectSummary>): ProjectSummary {
  return {
    applicationId: 1,
    postingId: 10,
    postingTitle: 'Tutor for CSCI 2110',
    viewerRole: 'APPLICANT',
    otherPersonName: 'Sarah Chen',
    status: 'IN_PROGRESS',
    nextDueDate: '2026-12-20',
    ...overrides,
  };
}

function Location() {
  return <span data-testid="location">{useLocation().pathname}</span>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/my-projects']}>
      <Routes>
        <Route path="/my-projects" element={<MyProjectsPage />} />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function cardFor(title: string) {
  const heading = await screen.findByText(title);
  return heading.closest('[data-testid="project-card"]') as HTMLElement;
}

describe('MyProjectsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // US-37 AC1: each project with its posting title, the other person, the next due date and status
  it('lists each project with the other person, the next due date and its status', async () => {
    service.getMyProjects.mockResolvedValue([
      summary({}),
      summary({
        applicationId: 2,
        postingTitle: 'Design a club logo',
        viewerRole: 'POSTER',
        otherPersonName: 'Alex Kim',
        nextDueDate: '2026-12-05',
      }),
    ]);

    renderPage();

    const tutoring = await cardFor('Tutor for CSCI 2110');
    expect(within(tutoring).getByText('With Sarah Chen')).toBeInTheDocument();
    expect(within(tutoring).getByText('You applied')).toBeInTheDocument();
    expect(within(tutoring).getByText(`Next due ${formatCalendarDate('2026-12-20')}`)).toBeInTheDocument();
    expect(within(tutoring).getByText('In progress')).toBeInTheDocument();
    const logo = await cardFor('Design a club logo');
    expect(within(logo).getByText('With Alex Kim')).toBeInTheDocument();
    expect(within(logo).getByText('You posted this')).toBeInTheDocument();
  });

  it('shows completed and cancelled projects with nothing left due', async () => {
    service.getMyProjects.mockResolvedValue([
      summary({ applicationId: 3, postingTitle: 'Proofread an essay', status: 'COMPLETED', nextDueDate: null }),
      summary({ applicationId: 4, postingTitle: 'Build a website', status: 'CANCELLED', nextDueDate: null }),
    ]);

    renderPage();

    const done = await cardFor('Proofread an essay');
    expect(within(done).getByText('Completed')).toBeInTheDocument();
    expect(within(done).getByText('Nothing due')).toBeInTheDocument();
    const dropped = await cardFor('Build a website');
    expect(within(dropped).getByText('Cancelled')).toBeInTheDocument();
    expect(within(dropped).queryByText(/Next due/)).toBeNull();
  });

  it('shows a project in dispute with its next due date', async () => {
    service.getMyProjects.mockResolvedValue([
      summary({ applicationId: 5, postingTitle: 'Design a club logo', status: 'IN_DISPUTE', nextDueDate: '2026-12-09' }),
    ]);

    renderPage();

    const disputed = await cardFor('Design a club logo');
    expect(within(disputed).getByText('In dispute')).toBeInTheDocument();
    expect(within(disputed).getByText(`Next due ${formatCalendarDate('2026-12-09')}`)).toBeInTheDocument();
  });

  // US-37 AC2: opening a project shows its scope, due date and milestones on the project page
  it('opens the project page', async () => {
    service.getMyProjects.mockResolvedValue([summary({ applicationId: 7 })]);

    renderPage();
    const card = await cardFor('Tutor for CSCI 2110');
    await userEvent.click(within(card).getByRole('link', { name: 'Open project' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/applications/7/project');
  });

  it('explains when there are no projects yet', async () => {
    service.getMyProjects.mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText(/No projects yet/)).toBeInTheDocument();
  });

  it('says so when the projects cannot be loaded', async () => {
    service.getMyProjects.mockRejectedValue(new Error('network'));

    renderPage();

    expect(await screen.findByText('Could not load your projects. Please try again.')).toBeInTheDocument();
  });
});
