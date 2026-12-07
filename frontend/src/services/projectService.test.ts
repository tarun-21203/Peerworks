import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '../lib/api';
import { projectService } from './projectService';

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const payload = { id: 1 };

describe('projectService', () => {
  afterEach(() => vi.resetAllMocks());

  it.each([
    ['getMyProjects', () => projectService.getMyProjects(), '/projects'],
    ['getProject', () => projectService.getProject(9), '/applications/9/project'],
  ])('%s reads %s', async (_name, call, url) => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: payload } });

    await expect(call()).resolves.toEqual(payload);

    expect(api.get).toHaveBeenCalledWith(url);
  });

  // Each project action posts to its own endpoint, with a body only where the action carries one.
  it.each([
    ['proposeBooking', () => projectService.proposeBooking(9, { scope: 'Logo', dueDate: '2026-12-20', amount: 40 }),
      '/applications/9/bookings', { scope: 'Logo', dueDate: '2026-12-20', amount: 40 }],
    ['confirmBooking', () => projectService.confirmBooking(3), '/bookings/3/confirm', undefined],
    ['declineBooking', () => projectService.declineBooking(3), '/bookings/3/decline', undefined],
    ['raiseDispute', () => projectService.raiseDispute(3, { reason: 'Not delivered' }),
      '/bookings/3/dispute', { reason: 'Not delivered' }],
    ['respondToDispute', () => projectService.respondToDispute(3, { response: 'It was delivered' }),
      '/bookings/3/dispute/respond', { response: 'It was delivered' }],
    ['addMilestone', () => projectService.addMilestone(9, { title: 'Draft', dueDate: '2026-12-15' }),
      '/applications/9/milestones', { title: 'Draft', dueDate: '2026-12-15' }],
    ['markMilestoneDone', () => projectService.markMilestoneDone(5), '/milestones/5/done', undefined],
    ['confirmMilestone', () => projectService.confirmMilestone(5), '/milestones/5/confirm', undefined],
    ['sendBackMilestone', () => projectService.sendBackMilestone(5, 'Fix the colours'),
      '/milestones/5/send-back', { note: 'Fix the colours' }],
    ['requestCancellation', () => projectService.requestCancellation(9, 'Plans changed'),
      '/applications/9/cancellation', { reason: 'Plans changed' }],
    ['agreeToCancellation', () => projectService.agreeToCancellation(9), '/applications/9/cancellation/agree', undefined],
    ['declineCancellation', () => projectService.declineCancellation(9),
      '/applications/9/cancellation/decline', undefined],
    ['completeProject', () => projectService.completeProject(9), '/applications/9/complete', undefined],
  ])('%s posts to %s', async (_name, call, url, body) => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: payload } });

    await expect(call()).resolves.toEqual(payload);

    const expectedArgs = body === undefined ? [url] : [url, body];
    expect(api.post).toHaveBeenCalledWith(...expectedArgs);
  });

  it('updates a milestone', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { data: payload } });

    await expect(projectService.updateMilestone(5, { title: 'Final', dueDate: '2026-12-18' })).resolves.toEqual(payload);

    expect(api.put).toHaveBeenCalledWith('/milestones/5', { title: 'Final', dueDate: '2026-12-18' });
  });

  it('deletes a milestone', async () => {
    vi.mocked(api.delete).mockResolvedValue({ data: {} });

    await projectService.deleteMilestone(5);

    expect(api.delete).toHaveBeenCalledWith('/milestones/5');
  });
});
