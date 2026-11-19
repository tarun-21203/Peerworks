import { describe, expect, it, vi } from 'vitest';
import api from '../lib/api';
import { paymentService } from './paymentService';
import type { Payment } from '../types';

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

function releasedPayment(): Payment {
  return {
    id: 1,
    applicationId: 8,
    amount: 20,
    status: 'RELEASED',
    gatewayReference: 'sim-123',
    cardLast4: '4242',
    createdAt: new Date().toISOString(),
  };
}

// US-41: marking the project complete releases the held payment.
describe('paymentService (US-41)', () => {
  it('marks the project complete and returns the released payment', async () => {
    const released = releasedPayment();
    vi.mocked(api.post).mockResolvedValue({ data: { data: released } });

    const result = await paymentService.markComplete(8);

    expect(api.post).toHaveBeenCalledWith('/payments/application/8/complete');
    expect(result).toEqual(released);
  });
});
