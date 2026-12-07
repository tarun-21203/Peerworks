import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminRoute from './AdminRoute';
import { useAuth } from './AuthContext';
import ProtectedRoute from './ProtectedRoute';
import { afterLoginPath } from './redirect';
import { student } from '../test/fixtures';

vi.mock('./AuthContext', () => ({ useAuth: vi.fn() }));

type Auth = ReturnType<typeof useAuth>;

function signedIn(user: ReturnType<typeof student> | null, loading = false) {
  vi.mocked(useAuth).mockReturnValue({ user, loading } as unknown as Auth);
}

/** The login page shows where the guard said to come back to. */
function LoginStandIn() {
  const from = (useLocation().state as { from?: string } | null)?.from;
  return <span data-testid="login">back to {from}</span>;
}

function renderGuarded(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<LoginStandIn />} />
        <Route path="/feed" element={<ProtectedRoute><h1>Feed</h1></ProtectedRoute>} />
        <Route path="/admin" element={<AdminRoute><h1>Admin home</h1></AdminRoute>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute (US-03 AC2)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows the page to a signed-in user', () => {
    signedIn(student());
    renderGuarded('/feed');

    expect(screen.getByRole('heading', { name: 'Feed' })).toBeInTheDocument();
  });

  it('sends a visitor to log in and remembers the page, query included', () => {
    signedIn(null);
    renderGuarded('/feed?q=logo');

    expect(screen.getByTestId('login')).toHaveTextContent('back to /feed?q=logo');
  });

  it('waits while the session is being checked', () => {
    signedIn(null, true);
    renderGuarded('/feed');

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByTestId('login')).not.toBeInTheDocument();
  });
});

describe('AdminRoute (US-25)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('lets an administrator in', () => {
    signedIn(student({ role: 'ADMIN' }));
    renderGuarded('/admin');

    expect(screen.getByRole('heading', { name: 'Admin home' })).toBeInTheDocument();
  });

  it('denies a student', () => {
    signedIn(student());
    renderGuarded('/admin');

    expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to postings' })).toHaveAttribute('href', '/postings');
    expect(screen.queryByRole('heading', { name: 'Admin home' })).not.toBeInTheDocument();
  });

  it('sends a visitor to log in first', () => {
    signedIn(null);
    renderGuarded('/admin');

    expect(screen.getByTestId('login')).toHaveTextContent('back to /admin');
  });

  it('waits while the session is being checked', () => {
    signedIn(null, true);
    renderGuarded('/admin');

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});

describe('afterLoginPath', () => {
  it('returns to the in-app page that asked for a login', () => {
    expect(afterLoginPath({ from: '/postings/4' }, 'STUDENT')).toBe('/postings/4');
  });

  it.each([
    ['an administrator', 'ADMIN', '/admin'],
    ['a student', 'STUDENT', '/postings'],
    ['an unknown role', undefined, '/postings'],
  ])('sends %s to their home without a saved page', (_label, role, path) => {
    expect(afterLoginPath(null, role)).toBe(path);
  });

  // Only in-app paths: an absolute or protocol-relative URL could send the user to another site.
  it.each([{ from: 'https://evil.example' }, { from: '//evil.example' }, { from: 42 }])(
    'ignores the unsafe saved page %j',
    (state) => {
      expect(afterLoginPath(state, 'STUDENT')).toBe('/postings');
    },
  );
});
