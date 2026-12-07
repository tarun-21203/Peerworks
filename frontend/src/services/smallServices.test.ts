import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '../lib/api';
import { messageService } from './messageService';
import { paymentService } from './paymentService';
import { payoutService } from './payoutService';
import { reviewService } from './reviewService';

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const payload = { id: 1 };

// The message, payment, payout and review services are thin wrappers: each call
// goes to one endpoint and returns the body's data.
describe('message, payment, payout and review services', () => {
  afterEach(() => vi.resetAllMocks());

  it.each([
    ['messageService.getConversations', () => messageService.getConversations(), '/conversations'],
    ['messageService.getConversation', () => messageService.getConversation(9), '/applications/9/messages'],
    ['paymentService.getPaymentStatus', () => paymentService.getPaymentStatus(9), '/payments/application/9'],
    ['payoutService.getPayoutDetails', () => payoutService.getPayoutDetails(), '/payout-details'],
    ['payoutService.getPayoutStatus', () => payoutService.getPayoutStatus(), '/payout-details/status'],
    ['reviewService.getApplicationStatus', () => reviewService.getApplicationStatus(9), '/reviews/applications/9'],
    ['reviewService.getUserReviews', () => reviewService.getUserReviews(2), '/reviews/users/2'],
  ])('%s reads %s', async (_name, call, url) => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: payload } });

    await expect(call()).resolves.toEqual(payload);

    expect(api.get).toHaveBeenCalledWith(url);
  });

  it.each([
    ['messageService.sendMessage', () => messageService.sendMessage(9, 'Hello'), '/applications/9/messages',
      { body: 'Hello' }],
    ['paymentService.pay', () => paymentService.pay(9, { cardNumber: '4242424242424242', expiry: '12/29', cvc: '123' }),
      '/payments', { applicationId: 9, cardNumber: '4242424242424242', expiry: '12/29', cvc: '123' }],
    ['payoutService.savePayoutDetails',
      () => payoutService.savePayoutDetails({ accountHolderName: 'Sam', bankName: 'RBC', accountNumber: '12345678' }),
      '/payout-details', { accountHolderName: 'Sam', bankName: 'RBC', accountNumber: '12345678' }],
    ['reviewService.createReview', () => reviewService.createReview(9, { rating: 5, comment: 'Great' }),
      '/reviews/applications/9', { rating: 5, comment: 'Great' }],
  ])('%s posts to %s', async (_name, call, url, body) => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: payload } });

    await expect(call()).resolves.toEqual(payload);

    expect(api.post).toHaveBeenCalledWith(url, body);
  });
});
