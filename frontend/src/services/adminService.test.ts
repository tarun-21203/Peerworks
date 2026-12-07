import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '../lib/api';
import { adminService } from './adminService';

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const payload = [{ id: 1 }];

describe('adminService', () => {
  afterEach(() => vi.resetAllMocks());

  // The admin endpoints return the body itself, without the { data } envelope.
  it.each([
    ['getUsers', () => adminService.getUsers(), '/admin/users'],
    ['getUserPostings', () => adminService.getUserPostings(4), '/admin/users/4/postings'],
    ['getAllPostings', () => adminService.getAllPostings(), '/admin/postings'],
    ['getReviews', () => adminService.getReviews(), '/admin/reviews'],
    ['getDispute', () => adminService.getDispute(3), '/admin/disputes/3'],
    ['getOverview', () => adminService.getOverview(), '/admin/overview'],
  ])('%s reads %s', async (_name, call, url) => {
    vi.mocked(api.get).mockResolvedValue({ data: payload });

    await expect(call()).resolves.toEqual(payload);

    expect(api.get).toHaveBeenCalledWith(url);
  });

  it('lists open disputes by default', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: payload });

    await adminService.getDisputes();

    expect(api.get).toHaveBeenCalledWith('/admin/disputes', { params: { status: 'OPEN' } });
  });

  it('lists decided disputes when asked', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: payload });

    await adminService.getDisputes('RESOLVED');

    expect(api.get).toHaveBeenCalledWith('/admin/disputes', { params: { status: 'RESOLVED' } });
  });

  it.each([
    ['suspendUser', () => adminService.suspendUser(4, 'Spam'), '/admin/users/4/suspend', { reason: 'Spam' }],
    ['removePosting', () => adminService.removePosting(8, 'Off-topic'), '/admin/postings/8/remove',
      { reason: 'Off-topic' }],
    ['resolveDispute', () => adminService.resolveDispute(3, 'REFUND', 'Work not delivered'),
      '/admin/disputes/3/resolve', { outcome: 'REFUND', note: 'Work not delivered' }],
  ])('%s posts the reason to %s', async (_name, call, url, body) => {
    vi.mocked(api.post).mockResolvedValue({ data: payload });

    await call();

    expect(api.post).toHaveBeenCalledWith(url, body);
  });

  it('reinstates a user', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 4, suspended: false } });

    await expect(adminService.reinstateUser(4)).resolves.toEqual({ id: 4, suspended: false });

    expect(api.post).toHaveBeenCalledWith('/admin/users/4/reinstate');
  });

  it('removes a review', async () => {
    vi.mocked(api.delete).mockResolvedValue({ data: {} });

    await adminService.removeReview(6);

    expect(api.delete).toHaveBeenCalledWith('/admin/reviews/6');
  });
});
