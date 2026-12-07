import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PaymentForm from './PaymentForm';
import { paymentService } from '../services/paymentService';
import type { Payment } from '../types';

vi.mock('../services/paymentService', () => ({
  paymentService: {
    pay: vi.fn(),
    getPaymentStatus: vi.fn(),
  },
}));

const service = vi.mocked(paymentService);

function heldPayment(): Payment {
  return {
    id: 1,
    applicationId: 7,
    amount: 20,
    status: 'HELD',
    gatewayReference: 'sim-123',
    cardLast4: '4242',
    createdAt: new Date().toISOString(),
  };
}

function renderForm(onPaid: (payment: Payment) => void = () => {}) {
  render(
    <PaymentForm open applicationId={7} onClose={() => {}} onPaid={onPaid} />,
  );
}

async function fillAndPay(cardNumber = '4242424242424242') {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Card number'), cardNumber);
  await user.type(screen.getByLabelText('Expiry (MM/YY)'), '12/29');
  await user.type(screen.getByLabelText('CVC'), '123');
  await user.click(screen.getByRole('button', { name: 'Pay' }));
  return user;
}

describe('PaymentForm (US-39)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  // US-39 AC1: paying on a confirmed booking holds the agreed amount.
  it('holds the payment and reports it on a successful card', async () => {
    const payment = heldPayment();
    service.pay.mockResolvedValue(payment);
    const onPaid = vi.fn();

    renderForm(onPaid);
    await fillAndPay();

    expect(service.pay).toHaveBeenCalledWith(7, {
      cardNumber: '4242424242424242',
      expiry: '12/29',
      cvc: '123',
    });
    expect(await screen.findByText('Payment held')).toBeInTheDocument();
    expect(screen.getByText('Card ending in 4242')).toBeInTheDocument();
    expect(onPaid).toHaveBeenCalledWith(payment);
  });

  // US-39 AC2: a failed payment tells the poster and holds nothing.
  it('shows the decline and holds nothing on a declined card', async () => {
    service.pay.mockRejectedValue(new Error('Payment declined.'));
    const onPaid = vi.fn();

    renderForm(onPaid);
    await fillAndPay('4000000000000002');

    expect(await screen.findByText('Payment declined. Nothing was held. Try another card.'))
      .toBeInTheDocument();
    expect(onPaid).not.toHaveBeenCalled();
  });

  // US-39 AC3: a booking with no agreed amount needs no payment.
  it('says no payment is needed when the booking has no agreed amount', async () => {
    service.pay.mockResolvedValue({
      id: null,
      applicationId: 7,
      amount: null,
      status: 'NO_PAYMENT_REQUIRED',
      gatewayReference: null,
      cardLast4: null,
      createdAt: null,
    });
    const onPaid = vi.fn();

    renderForm(onPaid);
    await fillAndPay();

    expect(await screen.findByText('No payment needed for this booking.')).toBeInTheDocument();
    expect(onPaid).not.toHaveBeenCalled();
  });

  it('rejects card details that fail validation without calling the service', async () => {
    renderForm();

    await fillAndPay('123');

    expect(await screen.findByText('Enter a 16-digit card number')).toBeInTheDocument();
    expect(service.pay).not.toHaveBeenCalled();
  });

  it('refuses an expired card without calling the service', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText('Card number'), '4242424242424242');
    await user.type(screen.getByLabelText('Expiry (MM/YY)'), '01/20');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Pay' }));

    expect(await screen.findByText('This card has expired')).toBeInTheDocument();
    expect(service.pay).not.toHaveBeenCalled();
  });

  it('takes only digits for the card number and CVC', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText('Card number'), 'abcd 4242');
    await user.type(screen.getByLabelText('CVC'), 'x1y2');

    expect(screen.getByLabelText('Card number')).toHaveValue('4242');
    expect(screen.getByLabelText('CVC')).toHaveValue('12');
  });
});
