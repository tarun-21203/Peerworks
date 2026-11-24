import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PostingDetailsPage from './PostingDetailsPage';
import { postingService } from '../services/postingService';
import { reviewService } from '../services/reviewService';
import type { PostingDetail } from '../types';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../services/postingService', () => ({
  postingService: {
    getPostingById: vi.fn(),
  },
}));

vi.mock('../services/reviewService', () => ({
  reviewService: {
    getUserReviews: vi.fn(),
  },
}));

const service = vi.mocked(postingService);
const reviews = vi.mocked(reviewService);

function posting(overrides: Partial<PostingDetail>): PostingDetail {
  return {
    id: 3,
    title: 'Tutor for CSCI 2110',
    description: 'Weekly help with data structures assignments.',
    skillNeeded: 'Java',
    domain: 'Tutoring',
    timeCommitment: '3 hrs/week',
    commitmentType: 'PART_TIME',
    compensation: 20,
    status: 'OPEN',
    createdAt: new Date().toISOString(),
    posterId: 1,
    posterName: 'Sarah Chen',
    posterDepartment: 'Computer Science',
    posterEmail: 'sarah@dal.ca',
    hasApplied: false,
    isOwner: false,
    myApplicationId: null,
    ...overrides,
  };
}

/** Shows where the Message button took the student. */
function CurrentPath() {
  return <p>Now at {useLocation().pathname}</p>;
}

function renderPage() {
  if (!reviews.getUserReviews.getMockImplementation()) {
    reviews.getUserReviews.mockResolvedValue({
      userId: 1,
      averageRating: 0,
      reviewCount: 0,
      reviews: [],
    });
  }

  render(
    <MemoryRouter initialEntries={['/postings/3']}>
      <Routes>
        <Route path="/postings/:id" element={<PostingDetailsPage />} />
        <Route path="*" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('PostingDetailsPage messaging', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // US-29 AC1: an applicant opens the conversation about their application from the posting.
  it('lets an applicant message the poster about their application', async () => {
    service.getPostingById.mockResolvedValue(posting({ hasApplied: true, myApplicationId: 7 }));
    const user = userEvent.setup();

    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Message Sarah Chen' }));

    expect(screen.getByText('Now at /applications/7/messages')).toBeInTheDocument();
  });

  it('offers no Message button before applying', async () => {
    service.getPostingById.mockResolvedValue(posting({}));

    renderPage();

    expect(await screen.findByRole('button', { name: 'Apply to this posting' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Message Sarah Chen' })).not.toBeInTheDocument();
  });
});

describe('PostingDetailsPage poster reviews (US-43)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('shows the poster average rating', async () => {
    service.getPostingById.mockResolvedValue(posting({}));
    reviews.getUserReviews.mockResolvedValue({
      userId: 1,
      averageRating: 4.25,
      reviewCount: 4,
      reviews: [],
    });

    renderPage();

    expect(await screen.findByText('Average rating: 4.3 / 5 (4 reviews)')).toBeInTheDocument();
    expect(reviews.getUserReviews).toHaveBeenCalledWith(1);
  });

  it('says no reviews yet when the poster has no reviews', async () => {
    service.getPostingById.mockResolvedValue(posting({}));

    renderPage();

    expect(await screen.findByText('no reviews yet')).toBeInTheDocument();
  });
});
