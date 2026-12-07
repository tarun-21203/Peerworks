import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '../lib/api';
import { applicationService } from './applicationService';

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const application = { id: 7, status: 'PENDING' };

describe('applicationService', () => {
  afterEach(() => vi.resetAllMocks());

  // US-14: applying sends the note to the posting's applications.
  it('applies to a posting with the note', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: application } });

    await expect(applicationService.applyToPosting(3, { shortNote: 'I can help' })).resolves.toEqual(application);

    expect(api.post).toHaveBeenCalledWith('/postings/3/applications', { shortNote: 'I can help' });
  });

  it.each([
    ['getMyApplications', () => applicationService.getMyApplications(), '/applications/my'],
    ['getPostingApplications', () => applicationService.getPostingApplications(3), '/postings/3/applications'],
  ])('%s reads the list from %s', async (_name, call, url) => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: [application] } });

    await expect(call()).resolves.toEqual([application]);

    expect(api.get).toHaveBeenCalledWith(url);
  });

  it.each([
    ['acceptApplication', () => applicationService.acceptApplication(7), '/applications/7/accept'],
    ['declineApplication', () => applicationService.declineApplication(7), '/applications/7/decline'],
  ])('%s posts to %s', async (_name, call, url) => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: application } });

    await expect(call()).resolves.toEqual(application);

    expect(api.post).toHaveBeenCalledWith(url);
  });
});
