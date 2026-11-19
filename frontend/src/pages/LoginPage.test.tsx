import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from './LoginPage';
import { useAuth } from '../auth/AuthContext';
import { apiError, suspendedError } from '../test/apiErrors';

vi.mock('../auth/AuthContext', () => ({ useAuth: vi.fn() }));

const login = vi.fn();

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <LoginPage />
    </MemoryRouter>,
  );
}

async function logIn() {
  await userEvent.type(screen.getByLabelText(/university email/i), 'sam@dal.ca');
  await userEvent.type(screen.getByLabelText(/^password/i), 'Str0ng!Pass1');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(useAuth).mockReturnValue({ login } as unknown as ReturnType<typeof useAuth>);
  });

  // US-46 AC2: a suspended user is told so in a popup listing every admin.
  it('shows the suspended popup with every admin email', async () => {
    login.mockRejectedValue(suspendedError(['chauhan@dal.ca', 'tarun@dal.ca']));
    renderPage();

    await logIn();

    const dialog = await screen.findByRole('dialog', { name: 'Account suspended' });
    expect(dialog).toHaveTextContent('Your account has been suspended. Please contact admin.');
    expect(dialog).toHaveTextContent('Reason: Spam postings');
    expect(screen.getByRole('link', { name: 'chauhan@dal.ca' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'tarun@dal.ca' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'OK' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the usual message for a wrong password', async () => {
    login.mockRejectedValue(apiError(401, { message: 'Invalid email or password.' }));
    renderPage();

    await logIn();

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
