import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { useAuth } from './auth/AuthContext';
import { notificationService } from './services/notificationService';
import { student } from './test/fixtures';
import { peerworkTheme } from './theme';

vi.mock('./auth/AuthContext', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  useAuth: vi.fn(),
}));

// The pages behind the routes have their own tests; here they only say which one is showing.
vi.mock('./auth/SuspendedSessionGuard', () => ({ default: () => null }));
vi.mock('./pages/BrowsePostingsPage', () => ({ default: () => <h1>Feed page</h1> }));
vi.mock('./pages/admin/AdminHomePage', () => ({ default: () => <h1>Admin dashboard page</h1> }));
vi.mock('./pages/ProfilePage', () => ({ default: () => <h1>Profile page</h1> }));
// The app shell's sidebar asks for the unread count; keep that off the network.
vi.mock('./services/notificationService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./services/notificationService')>()),
  notificationService: { getUnreadCount: vi.fn() },
}));

function signedIn(user: ReturnType<typeof student> | null, loading = false) {
  vi.mocked(useAuth).mockReturnValue({ user, loading } as unknown as ReturnType<typeof useAuth>);
}

function renderAppAt(path: string) {
  window.history.pushState({}, '', path);
  render(
    <ThemeProvider theme={peerworkTheme}>
      <App />
    </ThemeProvider>,
  );
}

describe('App routes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(notificationService.getUnreadCount).mockResolvedValue(0);
  });

  it('shows the landing page to a visitor, with log in and sign up', () => {
    signedIn(null);
    renderAppAt('/');

    expect(screen.getByRole('heading', { name: 'Recent postings' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /sign up|get started/i })[0]).toHaveAttribute('href', '/signup');
    expect(screen.getAllByRole('link', { name: /log in/i })[0]).toHaveAttribute('href', '/login');
  });

  // US-11: a signed-in student lands on the feed; an administrator on the admin area (US-25).
  it.each([
    ['a student', student(), 'Feed page'],
    ['an administrator', student({ role: 'ADMIN' }), 'Admin dashboard page'],
  ])('sends %s from / to their home', (_label, user, heading) => {
    signedIn(user);
    renderAppAt('/');

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('keeps a signed-in user away from the login page', () => {
    signedIn(student());
    renderAppAt('/login');

    expect(screen.getByRole('heading', { name: 'Feed page' })).toBeInTheDocument();
  });

  it('shows sign up to a visitor', () => {
    signedIn(null);
    renderAppAt('/signup');

    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument();
  });

  it('puts the profile inside the app shell', () => {
    signedIn(student());
    renderAppAt('/profile');

    expect(screen.getByRole('heading', { name: 'Profile page' })).toBeInTheDocument();
  });

  it('sends an unknown address back to the start', () => {
    signedIn(null);
    renderAppAt('/no-such-page');

    expect(window.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { name: 'Recent postings' })).toBeInTheDocument();
  });

  it('renders nothing while the session is being checked', () => {
    signedIn(null, true);
    renderAppAt('/');

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
