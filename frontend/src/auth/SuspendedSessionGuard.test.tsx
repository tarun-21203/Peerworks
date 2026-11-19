import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SuspendedSessionGuard from './SuspendedSessionGuard';
import { useAuth } from './AuthContext';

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

function signedIn(suspendedAdminEmails: string[] | null) {
  vi.mocked(useAuth).mockReturnValue({
    user: student,
    suspendedAdminEmails,
    logout,
  } as unknown as ReturnType<typeof useAuth>);
}

/** Like the real logout, which clears the user and the suspension. */
function signOutOnLogout() {
  logout.mockImplementation(async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      suspendedAdminEmails: null,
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
    signedIn(['tarun@dal.ca']);
    renderAt('/postings');

    expect(await screen.findByText('Now at /notifications')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Account suspended' })).toHaveTextContent('tarun@dal.ca');
  });

  it('logs out and goes to the login page when OK is pressed', async () => {
    signedIn(['tarun@dal.ca']);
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
