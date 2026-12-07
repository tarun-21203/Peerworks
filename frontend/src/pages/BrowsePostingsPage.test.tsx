import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BrowsePostingsPage from './BrowsePostingsPage';
import { fetchMyProfile, type Profile } from '../lib/profileApi';
import { postingService } from '../services/postingService';
import { apiError } from '../test/apiErrors';
import { postingSummary } from '../test/fixtures';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../lib/profileApi', () => ({ fetchMyProfile: vi.fn() }));

vi.mock('../services/postingService', () => ({
  postingService: { getOpenPostings: vi.fn() },
}));

const getOpenPostings = vi.mocked(postingService.getOpenPostings);

function profileWithInterests(...names: string[]): Profile {
  return {
    name: 'Sam Lee',
    email: 'sam@dal.ca',
    department: 'Computer Science',
    bio: null,
    interests: names.map((name, index) => ({ id: index + 1, name })),
    skills: [],
    active: true,
  };
}

function Location() {
  return <span data-testid="location">{useLocation().pathname}</span>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/postings']}>
      <Routes>
        <Route path="/postings" element={<BrowsePostingsPage />} />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );
}

function lastFilters() {
  return getOpenPostings.mock.calls.at(-1)?.[0];
}

describe('BrowsePostingsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getOpenPostings.mockResolvedValue([postingSummary()]);
  });

  describe('with profile interests (US-13)', () => {
    beforeEach(() => {
      vi.mocked(fetchMyProfile).mockResolvedValue(profileWithInterests('Tutoring', 'Design'));
    });

    it('opens on postings for the student\'s interests', async () => {
      renderPage();

      expect(await screen.findByText('Calculus tutor')).toBeInTheDocument();
      expect(screen.getByText('Showing postings for your interests: Tutoring, Design')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'My interests' })).toHaveAttribute('aria-pressed', 'true');
      expect(getOpenPostings).toHaveBeenCalledTimes(1);
      expect(lastFilters()).toEqual(expect.objectContaining({ matchInterests: true, domain: 'All' }));
    });

    it('widens to every posting on "Show all postings"', async () => {
      renderPage();
      await screen.findByText('Calculus tutor');

      await userEvent.click(screen.getByRole('button', { name: 'Show all postings' }));

      await waitFor(() => expect(lastFilters()).toEqual(expect.objectContaining({ matchInterests: false })));
      expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('offers to see everything when nothing matches the interests', async () => {
      getOpenPostings.mockResolvedValue([]);
      renderPage();

      expect(await screen.findByText('No open postings match your interests right now.')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'See all postings' }));

      await waitFor(() => expect(lastFilters()).toEqual(expect.objectContaining({ matchInterests: false })));
    });

    it('turns the interest filter back on from the "My interests" pill', async () => {
      renderPage();
      await screen.findByText('Calculus tutor');
      await userEvent.click(screen.getByRole('button', { name: 'Design' }));
      await waitFor(() => expect(lastFilters()).toEqual(expect.objectContaining({ domain: 'Design' })));

      await userEvent.click(screen.getByRole('button', { name: 'My interests' }));

      await waitFor(() =>
        expect(lastFilters()).toEqual(expect.objectContaining({ matchInterests: true, domain: 'All' })),
      );
    });
  });

  describe('without interests', () => {
    it('asks the student to add interests and shows every posting', async () => {
      vi.mocked(fetchMyProfile).mockResolvedValue(profileWithInterests());
      renderPage();

      expect(
        await screen.findByText('Add interests to your profile to see the most relevant postings first.'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'My interests' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Add interests' }));

      expect(screen.getByTestId('location')).toHaveTextContent('/profile/edit');
    });

    it('shows the whole feed when the profile cannot be read', async () => {
      vi.mocked(fetchMyProfile).mockRejectedValue(new Error('offline'));
      renderPage();

      expect(await screen.findByText('Calculus tutor')).toBeInTheDocument();
      expect(lastFilters()).toEqual(expect.objectContaining({ matchInterests: false }));
    });

    it('treats a missing profile like one without interests', async () => {
      vi.mocked(fetchMyProfile).mockResolvedValue(null);
      renderPage();

      expect(
        await screen.findByText('Add interests to your profile to see the most relevant postings first.'),
      ).toBeInTheDocument();
    });
  });

  describe('filters (US-11, US-12)', () => {
    beforeEach(() => {
      vi.mocked(fetchMyProfile).mockResolvedValue(null);
    });

    it('filters by domain and commitment type', async () => {
      renderPage();
      await screen.findByText('Calculus tutor');

      await userEvent.click(screen.getByRole('button', { name: 'Research' }));
      await userEvent.click(screen.getByRole('combobox'));
      await userEvent.click(screen.getByRole('option', { name: 'Flexible' }));

      await waitFor(() =>
        expect(lastFilters()).toEqual(expect.objectContaining({ domain: 'Research', commitmentType: 'FLEXIBLE' })),
      );
    });

    it('searches by keyword', async () => {
      renderPage();
      await screen.findByText('Calculus tutor');

      await userEvent.type(screen.getByPlaceholderText('Search by title, skill or keyword'), 'logo');

      await waitFor(() => expect(lastFilters()).toEqual(expect.objectContaining({ search: 'logo' })));
    });

    it('says when no posting matches the filters', async () => {
      getOpenPostings.mockResolvedValue([]);
      renderPage();

      expect(await screen.findByText('No postings found matching your filters.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'See all postings' })).not.toBeInTheDocument();
    });

    it('shows the error when the feed cannot load', async () => {
      getOpenPostings.mockRejectedValue(apiError(500, { message: 'Database unavailable' }));
      renderPage();

      expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
      expect(screen.queryByText('Calculus tutor')).not.toBeInTheDocument();
    });
  });

  // US-08: a card opens the posting, by click or from the keyboard.
  describe('posting cards', () => {
    beforeEach(() => {
      vi.mocked(fetchMyProfile).mockResolvedValue(null);
    });

    it('shows the posting details on the card', async () => {
      renderPage();

      const card = await screen.findByRole('button', { name: /calculus tutor/i });
      expect(card).toHaveTextContent('Tutoring, posted by Riya Shah');
      expect(card).toHaveTextContent('2 hours a week');
    });

    it('opens the posting on click', async () => {
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: /calculus tutor/i }));

      expect(screen.getByTestId('location')).toHaveTextContent('/postings/4');
    });

    it.each(['{Enter}', ' '])('opens the posting with the %j key', async (key) => {
      renderPage();
      const card = await screen.findByRole('button', { name: /calculus tutor/i });

      card.focus();
      await userEvent.keyboard(key);

      expect(screen.getByTestId('location')).toHaveTextContent('/postings/4');
    });
  });
});
