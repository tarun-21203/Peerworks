import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SuspendedSessionGuard from './SuspendedSessionGuard';
import { useAuth } from './AuthContext';
import type { SuspendedNotice } from '../lib/api';

vi.mock('./AuthContext', () => ({ useAuth: vi.fn() }));

const logout = vi.fn();
const student = {
  id: 2,
  name: 'Sam Student',
  email: 'sam@dal.ca',
  role: 'STUDENT' as const,
  emailVerified: true,
  profileComplete: true,
};

function signedIn(suspendedNotice: SuspendedNotice | null) {
  vi.mocked(useAuth).mockReturnValue({
    user: student,
    suspendedNotice,
    logout,
  } as unknown as ReturnType<typeof useAuth>);
}

const SUSPENDED: SuspendedNotice = { adminEmails: ['tarun@dal.ca'], reason: 'Spam postings' };

/** Like the real logout, which clears the user and the suspension. */
function signOutOnLogout() {
  logout.mockImplementation(async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      suspendedNotice: null,
      logout,
    } as unknown as ReturnType<typeof useAuth>);
  });
}

function CurrentPath() {
  return <p>Now at {useLocation().pathname}</p>;
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <SuspendedSessionGuard />
      <Routes>
        <Route path="*" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SuspendedSessionGuard', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    logout.mockResolvedValue(undefined);
  });

  // US-46: a user suspended while logged in lands on their notifications
  // behind a popup telling them to contact an admin.
  it('sends a suspended session to notifications with the popup', async () => {
    signedIn(SUSPENDED);
    renderAt('/postings');

    expect(await screen.findByText('Now at /notifications')).toBeInTheDocument();
    const dialog = screen.getByRole('dialog', { name: 'Account suspended' });
    expect(dialog).toHaveTextContent('tarun@dal.ca');
    expect(dialog).toHaveTextContent('Reason: Spam postings');
  });

  it('logs out and goes to the login page when OK is pressed', async () => {
    signedIn(SUSPENDED);
    signOutOnLogout();
    renderAt('/postings');

    await userEvent.click(await screen.findByRole('button', { name: 'OK' }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Now at /login')).toBeInTheDocument();
  });

  it('does nothing while the account is active', () => {
    signedIn(null);
    renderAt('/postings');

    expect(screen.getByText('Now at /postings')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
