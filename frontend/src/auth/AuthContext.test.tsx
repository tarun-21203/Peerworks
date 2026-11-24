import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import { TOKEN_STORAGE_KEY, fetchCurrentUser, logout, onAccountSuspended, type SuspendedNotice } from '../lib/api';
import { suspendedError } from '../test/apiErrors';

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchCurrentUser: vi.fn(),
  logout: vi.fn(),
  onAccountSuspended: vi.fn(),
}));

const student = {
  id: 2,
  name: 'Sam Student',
  email: 'sam@dal.ca',
  role: 'STUDENT' as const,
  emailVerified: true,
  profileComplete: true,
};

function Probe() {
  const { user, suspendedNotice, logout: signOut } = useAuth();
  return (
    <>
      <p>User: {user?.email ?? 'none'}</p>
      <p>
        Suspended:{' '}
        {suspendedNotice ? `${suspendedNotice.adminEmails.join(', ')} (${suspendedNotice.reason})` : 'no'}
      </p>
      <button type="button" onClick={() => void signOut()}>
        Log out
      </button>
    </>
  );
}

function renderProvider() {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

/** The listener AuthProvider registered for suspensions found by any request. */
function suspensionListener() {
  const calls = vi.mocked(onAccountSuspended).mock.calls.filter(([listener]) => listener !== null);
  return calls[calls.length - 1][0] as (notice: SuspendedNotice) => void;
}

const SUSPENDED: SuspendedNotice = { adminEmails: ['tarun@dal.ca'], reason: 'Spam postings' };

describe('AuthProvider suspension', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'token');
    vi.mocked(logout).mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  // US-46: a request that finds the session suspended raises the popup.
  it('records a suspension reported by any request', async () => {
    vi.mocked(fetchCurrentUser).mockResolvedValue(student);
    renderProvider();
    expect(await screen.findByText('User: sam@dal.ca')).toBeInTheDocument();

    act(() => suspensionListener()(SUSPENDED));

    expect(screen.getByText('Suspended: tarun@dal.ca (Spam postings)')).toBeInTheDocument();
  });

  // Reloading the page with a suspended session keeps the token so the
  // popup's OK can still end the session on the server.
  it('keeps a suspended session on reload so the popup can show', async () => {
    vi.mocked(fetchCurrentUser).mockRejectedValue(suspendedError(['tarun@dal.ca']));
    renderProvider();

    expect(await screen.findByText('Suspended: tarun@dal.ca (Spam postings)')).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('token');
  });

  // Suspension shows as soon as possible: the session is checked every 5 seconds.
  it('checks the session every 5 seconds while signed in', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(fetchCurrentUser).mockResolvedValue(student);
    renderProvider();
    expect(await screen.findByText('User: sam@dal.ca')).toBeInTheDocument();
    expect(fetchCurrentUser).toHaveBeenCalledTimes(1);

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(fetchCurrentUser).toHaveBeenCalledTimes(2);

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(fetchCurrentUser).toHaveBeenCalledTimes(3);
  });

  it('clears the suspension on logout', async () => {
    vi.mocked(fetchCurrentUser).mockResolvedValue(student);
    renderProvider();
    expect(await screen.findByText('User: sam@dal.ca')).toBeInTheDocument();
    act(() => suspensionListener()(SUSPENDED));

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByText('Suspended: no')).toBeInTheDocument();
    expect(screen.getByText('User: none')).toBeInTheDocument();
  });
});
