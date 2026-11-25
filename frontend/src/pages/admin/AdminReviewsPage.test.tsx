import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminReviewsPage from './AdminReviewsPage';
import { adminService } from '../../services/adminService';
import type { Review } from '../../types';

vi.mock('../../services/adminService', () => ({
  adminService: {
    getReviews: vi.fn(),
    removeReview: vi.fn(),
  },
}));

const service = vi.mocked(adminService);

const review: Review = {
  id: 8,
  applicationId: 5,
  postingId: 3,
  postingTitle: 'Math tutoring',
  reviewerId: 2,
  reviewerName: 'Alex Reviewer',
  revieweeId: 4,
  revieweeName: 'Sam Student',
  rating: 1,
  comment: 'Inappropriate comment',
  createdAt: new Date().toISOString(),
};

describe('AdminReviewsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('removes a review after administrator confirmation', async () => {
    service.getReviews.mockResolvedValue([review]);
    service.removeReview.mockResolvedValue(undefined);
    render(<AdminReviewsPage />);

    expect(await screen.findByText('Alex Reviewer reviewed Sam Student · 1/5')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Remove review' }));
    expect(screen.getByText(/no longer appear publicly/)).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove review' }));

    expect(service.removeReview).toHaveBeenCalledWith(8);
    expect(await screen.findByText('No reviews to moderate.')).toBeInTheDocument();
  });

  it('keeps the review and reports an error when removal fails', async () => {
    service.getReviews.mockResolvedValue([review]);
    service.removeReview.mockRejectedValue(new Error('network'));
    render(<AdminReviewsPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Remove review' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove review' }));

    expect(await within(screen.getByRole('dialog')).findByText('Could not remove this review. Please try again.')).toBeInTheDocument();
    expect(screen.getByText('Alex Reviewer reviewed Sam Student · 1/5')).toBeInTheDocument();
  });
});
