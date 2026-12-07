import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminHomePage from './AdminHomePage';
import AdminLayout from './AdminLayout';
import AdminPostsPage from './AdminPostsPage';
import AdminUsersPage from './AdminUsersPage';
import { useAuth } from '../../auth/AuthContext';
import { adminService, type AdminUser } from '../../services/adminService';
import { apiError } from '../../test/apiErrors';
import { postingSummary, student } from '../../test/fixtures';
import { useSmallScreen } from '../../test/media';

vi.mock('../../auth/AuthContext', () => ({ useAuth: vi.fn() }));

vi.mock('../../services/adminService', () => ({
  adminService: { getOverview: vi.fn(), getAllPostings: vi.fn(), getUsers: vi.fn() },
}));

const admin = vi.mocked(adminService);
const logout = vi.fn();

function adminUser(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 5,
    name: 'Riya Shah',
    email: 'riya@dal.ca',
    role: 'STUDENT',
    emailVerified: true,
    createdAt: '2026-10-01T12:00:00Z',
    suspended: false,
    ...overrides,
  };
}

function Location() {
  return <span data-testid="location">{useLocation().pathname}</span>;
}

/** The admin area as the app routes it: the shell with each page inside. */
function renderAdmin(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminHomePage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="posts" element={<AdminPostsPage />} />
          <Route path="*" element={<Location />} />
        </Route>
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** The admin shell alone: every admin page just shows where the navigation went. */
function renderNavOnly(path = '/admin') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Location />} />
          <Route path="*" element={<Location />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue({
    user: student({ name: 'Ada Admin', email: 'ada@dal.ca', role: 'ADMIN' }),
    logout,
  } as unknown as ReturnType<typeof useAuth>);
  admin.getOverview.mockResolvedValue({ userCount: 12, postingCount: 7, matchCount: 3 });
  admin.getAllPostings.mockResolvedValue([]);
  admin.getUsers.mockResolvedValue([]);
  logout.mockResolvedValue(undefined);
});

afterEach(() => vi.unstubAllGlobals());

// US-25: the admin shell and its navigation.
describe('AdminLayout', () => {
  it.each([
    ['Users', '/admin/users'],
    ['Posts', '/admin/posts'],
    ['Reviews', '/admin/reviews'],
    ['Disputes', '/admin/disputes'],
  ])('opens %s from the side navigation', async (label, path) => {
    renderNavOnly();
    const nav = screen.getByRole('navigation', { name: 'Admin navigation' });

    await userEvent.click(within(nav).getByText(label));

    expect(screen.getByTestId('location')).toHaveTextContent(path);
  });

  it('opens the dashboard from the side navigation', async () => {
    renderNavOnly('/admin/users');

    await userEvent.click(within(screen.getByRole('navigation')).getByText('Dashboard'));

    expect(screen.getByTestId('location')).toHaveTextContent('/admin');
  });

  it('goes back to the student app', async () => {
    renderAdmin('/admin');

    await userEvent.click(screen.getByText('Back to app'));

    expect(screen.getByTestId('location')).toHaveTextContent('/postings');
  });

  it('logs out and returns to the login page', async () => {
    renderAdmin('/admin');

    await userEvent.click(screen.getByText('Log out'));

    expect(logout).toHaveBeenCalled();
    expect(await screen.findByTestId('location')).toHaveTextContent('/login');
  });

  it('moves the navigation into a drawer on a small screen', async () => {
    useSmallScreen();
    renderAdmin('/admin');

    expect(screen.queryByRole('navigation', { name: 'Admin navigation' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    await userEvent.click(within(screen.getByRole('presentation')).getByText('Posts'));

    expect(await screen.findByText('No posts yet.')).toBeInTheDocument();
  });
});

// US-28: the live overview counts.
describe('AdminHomePage', () => {
  it('shows the live counts and who is signed in', async () => {
    renderAdmin('/admin');

    expect(await screen.findByText('12')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Signed in as Ada Admin (ada@dal.ca).')).toBeInTheDocument();
  });

  it('opens a section from its card', async () => {
    renderAdmin('/admin');
    await screen.findByText('12');

    await userEvent.click(screen.getByText('Decide payment disputes: release to the applicant or refund the poster.'));

    expect(screen.getByTestId('location')).toHaveTextContent('/admin/disputes');
  });

  it('shows the error when the overview cannot load', async () => {
    admin.getOverview.mockRejectedValue(apiError(403, { message: 'Admins only' }));
    renderAdmin('/admin');

    expect(await screen.findByText('Admins only')).toBeInTheDocument();
  });
});

// US-27 AC1: every posting, with its status.
describe('AdminPostsPage', () => {
  it('lists every posting with its status and opens it', async () => {
    admin.getAllPostings.mockResolvedValue([
      postingSummary({ id: 1, title: 'Open job', status: 'OPEN' }),
      postingSummary({ id: 2, title: 'Filled job', status: 'FILLED' }),
      postingSummary({ id: 3, title: 'Closed job', status: 'CLOSED' }),
      postingSummary({ id: 4, title: 'Removed job', status: 'REMOVED' }),
    ]);
    renderAdmin('/admin/posts');

    expect(await screen.findByText('Open job')).toBeInTheDocument();
    for (const status of ['Open', 'Filled', 'Closed', 'Removed']) {
      expect(screen.getByText(status)).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole('button', { name: /filled job/i }));

    expect(screen.getByTestId('location')).toHaveTextContent('/admin/posts/2');
  });

  it('shows the error when posts cannot load', async () => {
    admin.getAllPostings.mockRejectedValue(new Error('offline'));
    renderAdmin('/admin/posts');

    expect(await screen.findByText('Could not load posts. Please try again.')).toBeInTheDocument();
  });
});

// US-26 AC1 and US-46: every user, with suspended users marked.
describe('AdminUsersPage', () => {
  const users = [
    adminUser(),
    adminUser({ id: 6, name: 'Ada Admin', email: 'ada@dal.ca', role: 'ADMIN', emailVerified: false }),
    adminUser({ id: 7, name: 'Tom Ng', email: 'tom@dal.ca', suspended: true }),
  ];

  it('lists every user in a table and opens one', async () => {
    admin.getUsers.mockResolvedValue(users);
    renderAdmin('/admin/users');

    const row = (await screen.findByText('Tom Ng')).closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('Suspended');
    expect(screen.getByText('Ada Admin', { selector: 'td' }).closest('tr')).toHaveTextContent('AdminNo');
    await userEvent.click(row);

    expect(screen.getByTestId('location')).toHaveTextContent('/admin/users/7');
  });

  it('shows each user as a card on a small screen', async () => {
    useSmallScreen();
    admin.getUsers.mockResolvedValue(users);
    renderAdmin('/admin/users');

    expect(await screen.findByText('Tom Ng')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Not verified')).toBeInTheDocument();
    expect(screen.getByText('Suspended')).toBeInTheDocument();
    await userEvent.click(screen.getByText('riya@dal.ca'));

    expect(screen.getByTestId('location')).toHaveTextContent('/admin/users/5');
  });

  it('shows the error when users cannot load', async () => {
    admin.getUsers.mockRejectedValue(new Error('offline'));
    renderAdmin('/admin/users');

    expect(await screen.findByText('Could not load users. Please try again.')).toBeInTheDocument();
  });
});
