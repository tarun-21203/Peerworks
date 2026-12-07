import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ForgotPasswordPage from './ForgotPasswordPage';
import ResetPasswordPage from './ResetPasswordPage';
import SignUpPage from './SignUpPage';
import VerifyEmailPage from './VerifyEmailPage';
import LoginPage from './LoginPage';
import { useAuth } from '../auth/AuthContext';
import { forgotPassword, resendVerification, resetPassword, verifyEmail } from '../lib/api';
import { apiError } from '../test/apiErrors';

vi.mock('../auth/AuthContext', () => ({ useAuth: vi.fn() }));

// Keep apiErrorMessage real; only the network calls are replaced.
vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  verifyEmail: vi.fn(),
  resendVerification: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
}));

const register = vi.fn();
const PASSWORD = 'Str0ng!Pass1';

/** Shows where the app navigated to, and the e-mail it carried to the verify page. */
function Location() {
  const location = useLocation();
  const state = location.state as { email?: string } | null;
  return <span data-testid="location">{`${location.pathname} ${state?.email ?? ''}`.trim()}</span>;
}

function renderAt(entry: string | { pathname: string; state: unknown }) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue({ register, login: vi.fn() } as unknown as ReturnType<typeof useAuth>);
});

describe('SignUpPage (US-01)', () => {
  // Set in one change each: typing key by key re-renders the whole form and is slow on the CI runner.
  async function fillForm(confirm = PASSWORD) {
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: '  Sam Lee ' } });
    fireEvent.change(screen.getByLabelText(/university email/i), { target: { value: ' sam@dal.ca ' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: PASSWORD } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: confirm } });
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  }

  it('registers and moves on to verify the email', async () => {
    register.mockResolvedValue(undefined);
    renderAt('/signup');

    await fillForm();

    expect(register).toHaveBeenCalledWith('Sam Lee', 'sam@dal.ca', PASSWORD);
    expect(await screen.findByText('We sent a verification link to sam@dal.ca. Open it to activate your account.'))
      .toBeInTheDocument();
  });

  it('stops when the passwords do not match', async () => {
    renderAt('/signup');

    await fillForm('Different!Pass1');

    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  // The form checks the server's rules first and names each problem under its field.
  it('names every missing field and sends nothing', async () => {
    renderAt('/signup');

    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByText('Confirm your password')).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  it('refuses a non-Dal email and a weak password before sending', async () => {
    renderAt('/signup');

    await userEvent.type(screen.getByLabelText(/full name/i), 'Sam Lee');
    await userEvent.type(screen.getByLabelText(/university email/i), 'sam@gmail.com');
    await userEvent.type(screen.getByLabelText(/^password/i), 'weakpass');
    await userEvent.type(screen.getByLabelText(/confirm password/i), 'weakpass');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Use your @dal.ca email address')).toBeInTheDocument();
    expect(screen.getByText(/password must be at least 10 characters/i)).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  // US-01 AC2: a non-Dal address is refused with the API's reason.
  it('shows why the API refused the sign up', async () => {
    register.mockRejectedValue(apiError(400, { message: 'Only @dal.ca email addresses can register.' }));
    renderAt('/signup');

    await fillForm();

    expect(await screen.findByRole('alert')).toHaveTextContent('Only @dal.ca email addresses can register.');
  });

  it('shows and hides the password', async () => {
    renderAt('/signup');
    const password = screen.getByLabelText(/^password/i);

    await userEvent.click(screen.getAllByRole('button', { name: 'Show password' })[0]);
    expect(password).toHaveAttribute('type', 'text');

    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});

describe('VerifyEmailPage (US-02)', () => {
  it('verifies the address from the link', async () => {
    vi.mocked(verifyEmail).mockResolvedValue('Email verified.');
    renderAt('/verify-email?token=abc');

    expect(screen.getByText('Verifying…')).toBeInTheDocument();
    expect(await screen.findByText('Email verified.')).toBeInTheDocument();
    expect(verifyEmail).toHaveBeenCalledWith('abc');
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
  });

  // US-02 AC3: an expired link can be replaced with a fresh one.
  it('offers a fresh link when the token has expired', async () => {
    vi.mocked(verifyEmail).mockRejectedValue(apiError(400, { message: 'This link has expired.' }));
    vi.mocked(resendVerification).mockResolvedValue('Sent');
    renderAt('/verify-email?token=old');

    expect(await screen.findByText('This link has expired.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/dal email/i), 'sam@dal.ca');
    await userEvent.click(screen.getByRole('button', { name: 'Resend' }));

    expect(resendVerification).toHaveBeenCalledWith('sam@dal.ca');
    expect(await screen.findByText(/a new verification link is on its way/i)).toBeInTheDocument();
  });

  it('prefills the email the student signed up with', () => {
    renderAt({ pathname: '/verify-email', state: { email: 'sam@dal.ca' } });

    expect(screen.getByLabelText(/dal email/i)).toHaveValue('sam@dal.ca');
  });

  it('asks for the email when it does not know it', () => {
    renderAt('/verify-email');

    expect(screen.getByText(/enter your dal email below/i)).toBeInTheDocument();
  });

  it('refuses a non-Dal address before resending', async () => {
    renderAt('/verify-email');

    await userEvent.type(screen.getByLabelText(/dal email/i), 'sam@gmail.com');
    await userEvent.click(screen.getByRole('button', { name: 'Resend' }));

    expect(screen.getByText('Use your @dal.ca email address')).toBeInTheDocument();
    expect(resendVerification).not.toHaveBeenCalled();
  });

  it('shows the error when resending fails', async () => {
    vi.mocked(resendVerification).mockRejectedValue(new Error('offline'));
    vi.mocked(verifyEmail).mockRejectedValue(apiError(400, { message: 'This link has expired.' }));
    renderAt('/verify-email?token=old');
    await screen.findByText('This link has expired.');

    await userEvent.type(screen.getByLabelText(/dal email/i), 'sam@dal.ca');
    await userEvent.click(screen.getByRole('button', { name: 'Resend' }));

    expect(await screen.findByText('Could not resend the email.')).toBeInTheDocument();
  });
});

describe('LoginPage checks', () => {
  it('asks for the email and password before trying to log in', async () => {
    renderAt('/login');

    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
  });
});

describe('ForgotPasswordPage (US-03)', () => {
  it('refuses an address that is not an email before sending', async () => {
    renderAt('/forgot-password');

    await userEvent.type(screen.getByLabelText(/dal email/i), 'sam');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(forgotPassword).not.toHaveBeenCalled();
  });

  // The same answer for every address, so the page never reveals who is registered.
  it('sends the reset link and gives the same answer for every address', async () => {
    vi.mocked(forgotPassword).mockResolvedValue('Sent');
    renderAt('/forgot-password');

    await userEvent.type(screen.getByLabelText(/dal email/i), ' sam@dal.ca ');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(forgotPassword).toHaveBeenCalledWith('sam@dal.ca');
    expect(await screen.findByText(/a password reset link is on its way/i)).toBeInTheDocument();
  });

  it('shows the error when the request fails', async () => {
    vi.mocked(forgotPassword).mockRejectedValue(new Error('offline'));
    renderAt('/forgot-password');

    await userEvent.type(screen.getByLabelText(/dal email/i), 'sam@dal.ca');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not send the reset email.');
  });
});

describe('ResetPasswordPage (US-03)', () => {
  it('sets the new password from the link', async () => {
    vi.mocked(resetPassword).mockResolvedValue('Done');
    renderAt('/reset-password?token=tok');

    await userEvent.type(screen.getByLabelText(/new password/i), PASSWORD);
    await userEvent.click(screen.getByRole('button', { name: 'Reset password' }));

    expect(resetPassword).toHaveBeenCalledWith('tok', PASSWORD);
    expect(await screen.findByRole('link', { name: 'Log in with your new password' })).toBeInTheDocument();
  });

  it('refuses a weak password before sending', async () => {
    renderAt('/reset-password?token=tok');

    await userEvent.type(screen.getByLabelText(/new password/i), 'weak');
    await userEvent.click(screen.getByRole('button', { name: 'Reset password' }));

    expect(screen.getByText(/password must be at least 10 characters/i)).toBeInTheDocument();
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it('shows why the reset was refused', async () => {
    vi.mocked(resetPassword).mockRejectedValue(apiError(400, { message: 'Password is too weak.' }));
    renderAt('/reset-password?token=tok');

    await userEvent.type(screen.getByLabelText(/new password/i), PASSWORD);
    await userEvent.click(screen.getByRole('button', { name: 'Reset password' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Password is too weak.');
  });

  it('refuses a link without a token', () => {
    renderAt('/reset-password');

    expect(screen.getByRole('alert')).toHaveTextContent('This link is missing its token.');
    expect(screen.queryByRole('button', { name: 'Reset password' })).not.toBeInTheDocument();
  });
});
