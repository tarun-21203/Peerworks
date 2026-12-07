import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfileEditPage from './ProfileEditPage';
import ProfilePage from './ProfilePage';
import { useAuth } from '../auth/AuthContext';
import {
  createProfile,
  fetchMyProfile,
  fetchTagOptions,
  updateProfile,
  type Profile,
} from '../lib/profileApi';
import { apiError } from '../test/apiErrors';
import { student } from '../test/fixtures';

vi.mock('../auth/AuthContext', () => ({ useAuth: vi.fn() }));

vi.mock('../lib/profileApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/profileApi')>()),
  fetchMyProfile: vi.fn(),
  fetchTagOptions: vi.fn(),
  createProfile: vi.fn(),
  updateProfile: vi.fn(),
}));

const refreshUser = vi.fn();

const profile: Profile = {
  name: 'Sam Lee',
  email: 'sam@dal.ca',
  department: 'Computer Science',
  bio: 'Third-year student',
  interests: [{ id: 1, name: 'Design' }],
  skills: [{ id: 10, name: 'Java' }],
  active: true,
};

function Location() {
  return <span data-testid="location">{useLocation().pathname}</span>;
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/edit" element={<ProfileEditPage />} />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue({ user: student(), refreshUser } as unknown as ReturnType<typeof useAuth>);
  vi.mocked(fetchTagOptions).mockResolvedValue({
    interests: [
      { id: 1, name: 'Design' },
      { id: 2, name: 'Tutoring' },
    ],
    skills: [{ id: 10, name: 'Java' }],
  });
  refreshUser.mockResolvedValue(undefined);
});

describe('ProfilePage', () => {
  it('shows the profile with its tags', async () => {
    vi.mocked(fetchMyProfile).mockResolvedValue(profile);
    renderAt('/profile');

    expect(await screen.findByRole('heading', { name: 'Sam Lee' })).toBeInTheDocument();
    expect(screen.getByText('SL')).toBeInTheDocument();
    expect(screen.getByText('Computer Science')).toBeInTheDocument();
    expect(screen.getByText('Third-year student')).toBeInTheDocument();
    expect(screen.getByText('Design')).toBeInTheDocument();
    expect(screen.getByText('Java')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit profile' })).toHaveAttribute('href', '/profile/edit');
  });

  // US-04 AC3: an incomplete profile is flagged, with what is missing.
  it('flags an incomplete profile and its empty parts', async () => {
    vi.mocked(fetchMyProfile).mockResolvedValue({
      ...profile,
      department: null,
      bio: null,
      skills: [],
      active: false,
    });
    renderAt('/profile');

    expect(await screen.findByText(/your profile is incomplete/i)).toBeInTheDocument();
    expect(screen.getByText('No bio yet.')).toBeInTheDocument();
    expect(screen.getByText('None added yet.')).toBeInTheDocument();
  });

  it('sends a student without a profile to create one', async () => {
    vi.mocked(fetchMyProfile).mockResolvedValue(null);
    renderAt('/profile');

    expect(await screen.findByRole('heading', { name: 'Complete your profile' })).toBeInTheDocument();
  });

  it('shows the error when the profile cannot load', async () => {
    vi.mocked(fetchMyProfile).mockRejectedValue(apiError(500, { message: 'Server error' }));
    renderAt('/profile');

    expect(await screen.findByRole('alert')).toHaveTextContent('Server error');
  });
});

describe('ProfileEditPage', () => {
  // US-04 AC1: a new profile starts from the account name and is created.
  it('creates a new profile and refreshes the signed-in user', async () => {
    // No profile while the form loads; the new one once the profile page reads it back.
    vi.mocked(fetchMyProfile).mockResolvedValueOnce(null).mockResolvedValue(profile);
    vi.mocked(createProfile).mockResolvedValue(profile);
    renderAt('/profile/edit');

    expect(await screen.findByLabelText(/full name/i)).toHaveValue('Sam Lee');
    await userEvent.type(screen.getByLabelText(/department/i), 'Computer Science');
    await userEvent.click(screen.getByRole('button', { name: 'Tutoring' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create profile' }));

    expect(createProfile).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Sam Lee', department: 'Computer Science', interestIds: [2] }),
    );
    expect(refreshUser).toHaveBeenCalled();
    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument();
  });

  // US-06 AC1: editing starts from the saved profile and updates it.
  it('edits the existing profile', async () => {
    vi.mocked(fetchMyProfile).mockResolvedValue(profile);
    vi.mocked(updateProfile).mockResolvedValue(profile);
    renderAt('/profile/edit');

    expect(await screen.findByRole('heading', { name: 'Edit profile' })).toBeInTheDocument();
    expect(screen.getByLabelText(/department/i)).toHaveValue('Computer Science');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(updateProfile).toHaveBeenCalledWith({
      name: 'Sam Lee',
      department: 'Computer Science',
      bio: 'Third-year student',
      interestIds: [1],
      skillIds: [10],
    });
    expect(createProfile).not.toHaveBeenCalled();
  });

  it('cancels back to the profile when there is one', async () => {
    vi.mocked(fetchMyProfile).mockResolvedValue(profile);
    renderAt('/profile/edit');

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument();
  });

  it('cancels back to the feed for a student without a profile', async () => {
    vi.mocked(fetchMyProfile).mockResolvedValue(null);
    renderAt('/profile/edit');

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/postings');
  });

  it('shows the error when the form cannot load', async () => {
    vi.mocked(fetchMyProfile).mockResolvedValue(profile);
    vi.mocked(fetchTagOptions).mockRejectedValue(new Error('offline'));
    renderAt('/profile/edit');

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your profile.');
  });
});
