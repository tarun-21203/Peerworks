import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminPostingDetailsPage from './AdminPostingDetailsPage';
import { postingService } from '../../services/postingService';
import { adminService } from '../../services/adminService';
import type { PostingDetail } from '../../types';

vi.mock('../../services/postingService', () => ({
  postingService: { getPostingById: vi.fn() },
}));

vi.mock('../../services/adminService', () => ({
  adminService: { removePosting: vi.fn() },
}));

const postings = vi.mocked(postingService);
const admins = vi.mocked(adminService);

const posting: PostingDetail = {
  id: 12,
  title: 'Unsafe post',
  description: 'Post content',
  skillNeeded: 'Tutoring',
  domain: 'Education',
  timeCommitment: '2 hrs/week',
  commitmentType: 'PART_TIME',
  compensation: 15,
  status: 'OPEN',
  posterId: 3,
  posterName: 'Sam Student',
  posterDepartment: 'Computer Science',
  posterEmail: null,
  createdAt: new Date().toISOString(),
  hasApplied: false,
  isOwner: false,
  myApplicationId: null,
};

function CurrentPath() {
  return <p>Current route: {useLocation().pathname}</p>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/admin/posts/12']}>
      <Routes>
        <Route path="/admin/posts/:postId" element={<AdminPostingDetailsPage />} />
        <Route path="/admin/posts" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AdminPostingDetailsPage moderation', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    postings.getPostingById.mockResolvedValue(posting);
  });

  it('removes the post with a reason and returns to the admin list', async () => {
    admins.removePosting.mockResolvedValue(undefined);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Remove post' }));
    await userEvent.type(screen.getByLabelText(/reason/i), 'Breaks community rules');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove post' }),
    );

    expect(admins.removePosting).toHaveBeenCalledWith(12, 'Breaks community rules');
    expect(await screen.findByText('Current route: /admin/posts')).toBeInTheDocument();
  });

  it('displays a failed removal in the reason dialog', async () => {
    admins.removePosting.mockRejectedValue(new Error('network'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Remove post' }));
    await userEvent.type(screen.getByLabelText(/reason/i), 'Breaks community rules');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove post' }),
    );

    expect(
      await within(screen.getByRole('dialog')).findByText('Could not remove this post. Please try again.'),
    ).toBeInTheDocument();
  });
});
