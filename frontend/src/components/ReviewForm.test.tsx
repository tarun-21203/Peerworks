import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReviewForm from './ReviewForm';
import { reviewService } from '../services/reviewService';
import { apiError } from '../test/apiErrors';

vi.mock('../services/reviewService', () => ({
  reviewService: { getApplicationStatus: vi.fn(), createReview: vi.fn() },
}));

const reviews = vi.mocked(reviewService);

function renderForm() {
  render(<ReviewForm applicationId={7} revieweeName="Priya Nair" />);
}

describe('ReviewForm (US-43)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    reviews.getApplicationStatus.mockResolvedValue({
      applicationId: 7,
      completedAt: '2026-12-01T10:00:00Z',
      canReview: true,
      hasReviewed: false,
    });
  });

  it('submits the rating and the trimmed comment', async () => {
    reviews.createReview.mockResolvedValue({} as never);
    renderForm();

    await userEvent.click(await screen.findByRole('radio', { name: '4 Stars' }));
    fireEvent.change(screen.getByLabelText('Comment (optional)'), { target: { value: '  Great work  ' } });
    await userEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    expect(reviews.createReview).toHaveBeenCalledWith(7, { rating: 4, comment: 'Great work' });
    expect(await screen.findByText('Review submitted. Thank you.')).toBeInTheDocument();
  });

  // The button stays usable and says what is missing, instead of silently doing nothing.
  it('asks for a rating before submitting', async () => {
    renderForm();

    await userEvent.click(await screen.findByRole('button', { name: 'Submit review' }));

    expect(screen.getByText('Choose a rating from 1 to 5')).toBeInTheDocument();
    expect(reviews.createReview).not.toHaveBeenCalled();
  });

  it('shows why the review was refused', async () => {
    reviews.createReview.mockRejectedValue(apiError(409, { message: 'You already reviewed this project.' }));
    renderForm();

    await userEvent.click(await screen.findByRole('radio', { name: '5 Stars' }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    expect(await screen.findByText('You already reviewed this project.')).toBeInTheDocument();
  });

  it('says when the person was already reviewed', async () => {
    reviews.getApplicationStatus.mockResolvedValue({
      applicationId: 7,
      completedAt: '2026-12-01T10:00:00Z',
      canReview: false,
      hasReviewed: true,
    });
    renderForm();

    expect(await screen.findByText('You have already reviewed Priya Nair.')).toBeInTheDocument();
  });
});
