import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AccountSuspendedDialog from './AccountSuspendedDialog';

const ADMINS = ['chauhan@dal.ca', 'tarun@dal.ca'];

describe('AccountSuspendedDialog', () => {
  // US-46 AC2: the user is told their account is suspended and who to contact.
  it('says the account is suspended and lists every admin email', () => {
    render(<AccountSuspendedDialog open adminEmails={ADMINS} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: 'Account suspended' });
    expect(dialog).toHaveTextContent('Your account has been suspended. Please contact admin.');
    for (const email of ADMINS) {
      expect(screen.getByRole('link', { name: email })).toHaveAttribute('href', `mailto:${email}`);
    }
  });

  // The popup blocks the rest of the screen: Escape does not close it, only OK does.
  it('closes only through OK', async () => {
    const onClose = vi.fn();
    render(<AccountSuspendedDialog open adminEmails={ADMINS} onClose={onClose} />);

    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
