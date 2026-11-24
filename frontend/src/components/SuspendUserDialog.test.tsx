import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import SuspendUserDialog from './SuspendUserDialog';

function renderDialog(onConfirm = vi.fn().mockResolvedValue(undefined)) {
  render(<SuspendUserDialog open userName="Sam Student" onCancel={vi.fn()} onConfirm={onConfirm} />);
  return onConfirm;
}

describe('SuspendUserDialog', () => {
  // US-46 AC1: the administrator suspends with a short reason.
  it('suspends with the trimmed reason', async () => {
    const onConfirm = renderDialog();

    await userEvent.type(screen.getByLabelText(/reason/i), '  Spam postings  ');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend' }));

    expect(onConfirm).toHaveBeenCalledWith('Spam postings');
  });

  it('asks for a reason before suspending', async () => {
    const onConfirm = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Suspend' }));

    expect(await screen.findByText('Please give a reason.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('rejects a reason over 500 characters', async () => {
    const onConfirm = renderDialog();

    await userEvent.click(screen.getByLabelText(/reason/i));
    await userEvent.paste('x'.repeat(501));
    await userEvent.click(screen.getByRole('button', { name: 'Suspend' }));

    expect(await screen.findByText('Reason must be 500 characters or fewer.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows an error when suspending fails', async () => {
    renderDialog(vi.fn().mockRejectedValue(new Error('network')));

    await userEvent.type(screen.getByLabelText(/reason/i), 'Spam postings');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend' }));

    expect(await screen.findByText('Could not suspend this user. Please try again.')).toBeInTheDocument();
  });
});
