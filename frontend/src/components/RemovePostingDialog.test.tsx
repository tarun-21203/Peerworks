import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RemovePostingDialog from './RemovePostingDialog';

function renderDialog(onConfirm = vi.fn().mockResolvedValue(undefined)) {
  render(
    <RemovePostingDialog
      open
      postingTitle="Unsafe post"
      onCancel={vi.fn()}
      onConfirm={onConfirm}
    />,
  );
  return onConfirm;
}

describe('RemovePostingDialog', () => {
  it('submits the trimmed reason', async () => {
    const onConfirm = renderDialog();

    await userEvent.type(screen.getByLabelText(/reason/i), '  Breaks the rules  ');
    await userEvent.click(screen.getByRole('button', { name: 'Remove post' }));

    expect(onConfirm).toHaveBeenCalledWith('Breaks the rules');
  });

  it('requires a non-blank reason', async () => {
    const onConfirm = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Remove post' }));

    expect(await screen.findByText('Please give a reason.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('rejects a reason longer than 500 characters', async () => {
    const onConfirm = renderDialog();

    await userEvent.click(screen.getByLabelText(/reason/i));
    await userEvent.paste('x'.repeat(501));
    await userEvent.click(screen.getByRole('button', { name: 'Remove post' }));

    expect(await screen.findByText('Reason must be 500 characters or fewer.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows a request failure without dismissing the dialog', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('network'));
    renderDialog(onConfirm);

    await userEvent.type(screen.getByLabelText(/reason/i), 'Breaks the rules');
    await userEvent.click(screen.getByRole('button', { name: 'Remove post' }));

    expect(await screen.findByText('Could not remove this post. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
