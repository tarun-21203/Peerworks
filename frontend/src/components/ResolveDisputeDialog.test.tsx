import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ResolveDisputeDialog from './ResolveDisputeDialog';
import type { DisputeOutcome } from '../services/adminService';

function renderDialog(outcome: DisputeOutcome = 'RELEASE', onConfirm = vi.fn().mockResolvedValue(undefined)) {
  render(
    <ResolveDisputeDialog
      open
      outcome={outcome}
      postingTitle="Tutor for CSCI 2110"
      amount={20}
      posterName="Sarah Chen"
      applicantName="John Doe"
      onCancel={vi.fn()}
      onConfirm={onConfirm}
    />,
  );
  return onConfirm;
}

describe('ResolveDisputeDialog (US-47)', () => {
  it('AC2: explains a release goes to the applicant and completes the project', () => {
    renderDialog('RELEASE');

    expect(screen.getByRole('heading', { name: 'Release the payment to John Doe?' })).toBeInTheDocument();
    expect(screen.getByText(/\$20\.00 held for “Tutor for CSCI 2110” goes to John Doe/)).toBeInTheDocument();
    expect(screen.getByText(/project is marked complete/)).toBeInTheDocument();
  });

  it('AC2: explains a refund goes back to the poster and cancels the project', () => {
    renderDialog('REFUND');

    expect(screen.getByRole('heading', { name: 'Refund the payment to Sarah Chen?' })).toBeInTheDocument();
    expect(screen.getByText(/\$20\.00 held for “Tutor for CSCI 2110” goes back to Sarah Chen/)).toBeInTheDocument();
    expect(screen.getByText(/project is cancelled/)).toBeInTheDocument();
  });

  it('AC3: sends the trimmed note both students will see', async () => {
    const onConfirm = renderDialog('RELEASE');

    await userEvent.type(screen.getByLabelText(/note to both students/i), '  The work matches the scope.  ');
    await userEvent.click(screen.getByRole('button', { name: 'Release payment' }));

    expect(onConfirm).toHaveBeenCalledWith('The work matches the scope.');
  });

  it('requires a note before deciding', async () => {
    const onConfirm = renderDialog('REFUND');

    await userEvent.click(screen.getByRole('button', { name: 'Refund payment' }));

    expect(await screen.findByText('Please write a note for both students.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('rejects a note longer than 500 characters', async () => {
    const onConfirm = renderDialog('REFUND');

    await userEvent.click(screen.getByLabelText(/note to both students/i));
    await userEvent.paste('x'.repeat(501));
    await userEvent.click(screen.getByRole('button', { name: 'Refund payment' }));

    expect(await screen.findByText('Note must be 500 characters or fewer.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows a failed decision without closing the dialog', async () => {
    renderDialog('RELEASE', vi.fn().mockRejectedValue(new Error('network')));

    await userEvent.type(screen.getByLabelText(/note to both students/i), 'The work matches the scope.');
    await userEvent.click(screen.getByRole('button', { name: 'Release payment' }));

    expect(await screen.findByText('Could not save the decision. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
