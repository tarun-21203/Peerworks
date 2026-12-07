import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PayoutForm from './PayoutForm';
import { payoutService } from '../services/payoutService';
import type { PayoutDetails } from '../types';

vi.mock('../services/payoutService', () => ({
  payoutService: {
    savePayoutDetails: vi.fn(),
    getPayoutDetails: vi.fn(),
    getPayoutStatus: vi.fn(),
  },
}));

const service = vi.mocked(payoutService);

function savedDetails(): PayoutDetails {
  return {
    accountHolderName: 'Jane Doe',
    bankName: 'Scotiabank',
    accountLast4: '4567',
    updatedAt: new Date().toISOString(),
  };
}

function existingDetails(): PayoutDetails {
  return {
    accountHolderName: 'Jane Doe',
    bankName: 'Scotiabank',
    accountLast4: '1234',
    updatedAt: new Date().toISOString(),
  };
}

function renderForm(props: { existing?: PayoutDetails | null; onSaved?: (details: PayoutDetails) => void } = {}) {
  render(
    <PayoutForm
      open
      existing={props.existing ?? null}
      onClose={() => {}}
      onSaved={props.onSaved ?? (() => {})}
    />,
  );
}

async function fillAndSave(accountNumber = '1234567') {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Account holder name'), 'Jane Doe');
  await user.type(screen.getByLabelText('Bank name'), 'Scotiabank');
  await user.type(screen.getByLabelText('Account number'), accountNumber);
  await user.click(screen.getByRole('button', { name: 'Save payout details' }));
  return user;
}

describe('PayoutForm (US-40)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // US-40 AC1: saving valid details stores them and shows only the masked ending.
  it('saves valid details, shows the masked ending and reports it', async () => {
    const details = savedDetails();
    service.savePayoutDetails.mockResolvedValue(details);
    const onSaved = vi.fn();

    renderForm({ onSaved });
    await fillAndSave();

    expect(service.savePayoutDetails).toHaveBeenCalledWith({
      accountHolderName: 'Jane Doe',
      bankName: 'Scotiabank',
      accountNumber: '1234567',
    });
    expect(await screen.findByText('Account ending in 4567')).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledWith(details);
  });

  it('rejects a 6-digit account number without calling the service', async () => {
    renderForm();

    await fillAndSave('123456');

    expect(await screen.findByText('Enter an account number of 7 to 12 digits')).toBeInTheDocument();
    expect(service.savePayoutDetails).not.toHaveBeenCalled();
  });

  it('rejects a blank account holder name without calling the service', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText('Bank name'), 'Scotiabank');
    await user.type(screen.getByLabelText('Account number'), '1234567');
    await user.click(screen.getByRole('button', { name: 'Save payout details' }));

    expect(await screen.findByText('Enter the account holder name')).toBeInTheDocument();
    expect(service.savePayoutDetails).not.toHaveBeenCalled();
  });

  it('shows the error message when saving fails', async () => {
    service.savePayoutDetails.mockRejectedValue(new Error('Account number must be 7 to 12 digits'));
    const onSaved = vi.fn();

    renderForm({ onSaved });
    await fillAndSave();

    expect(await screen.findByText('Could not save payout details. Please try again.'))
      .toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('shows the current masked ending and prefills holder and bank when details exist', async () => {
    renderForm({ existing: existingDetails() });

    expect(await screen.findByText('Account ending in 1234')).toBeInTheDocument();
    expect(screen.getByLabelText('Account holder name')).toHaveValue('Jane Doe');
    expect(screen.getByLabelText('Bank name')).toHaveValue('Scotiabank');
    expect(screen.getByLabelText('Account number')).toHaveValue('');
  });

  // The payout_details columns hold 100 characters.
  it('refuses a holder or bank name longer than 100 characters without calling the service', async () => {
    const user = userEvent.setup();
    renderForm();
    fireEvent.change(screen.getByLabelText('Account holder name'), { target: { value: 'x'.repeat(101) } });
    fireEvent.change(screen.getByLabelText('Bank name'), { target: { value: 'y'.repeat(101) } });
    await user.type(screen.getByLabelText('Account number'), '1234567');
    await user.click(screen.getByRole('button', { name: 'Save payout details' }));

    expect(await screen.findByText('Account holder name must be 100 characters or fewer')).toBeInTheDocument();
    expect(screen.getByText('Bank name must be 100 characters or fewer')).toBeInTheDocument();
    expect(service.savePayoutDetails).not.toHaveBeenCalled();
  });

  it('takes only digits for the account number', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText('Account number'), 'ab12-34');

    expect(screen.getByLabelText('Account number')).toHaveValue('1234');
  });
});
