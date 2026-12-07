import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '../lib/api';
import type { CreatePostingInput } from '../types';
import { postingService } from './postingService';

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const posting = { id: 4, title: 'Calculus tutor' };
const input: CreatePostingInput = {
  title: 'Calculus tutor',
  description: 'Weekly help with first-year calculus',
  skillNeeded: 'Calculus',
  domain: 'Tutoring',
  timeCommitment: '2 hours a week',
  commitmentType: 'PART_TIME',
  compensation: 25,
};

describe('postingService', () => {
  afterEach(() => vi.resetAllMocks());

  describe('getOpenPostings', () => {
    function sentParams() {
      return vi.mocked(api.get).mock.calls[0][1]?.params;
    }

    it('sends no filters when none are chosen', async () => {
      vi.mocked(api.get).mockResolvedValue({ data: { data: [posting] } });

      await expect(postingService.getOpenPostings()).resolves.toEqual([posting]);

      expect(api.get).toHaveBeenCalledWith('/postings', { params: {} });
    });

    // US-12 and US-13: each chosen filter becomes a query parameter; the search is trimmed.
    it('sends every chosen filter', async () => {
      vi.mocked(api.get).mockResolvedValue({ data: { data: [] } });

      await postingService.getOpenPostings({
        domain: 'Design',
        commitmentType: 'PART_TIME',
        search: '  logo  ',
        matchInterests: true,
      });

      expect(sentParams()).toEqual({ domain: 'Design', commitmentType: 'PART_TIME', q: 'logo', matchInterests: 'true' });
    });

    it.each([
      ['the "All" domain', { domain: 'All' }],
      ['the "Any commitment" choice', { commitmentType: 'Any commitment' }],
      ['the "ALL" commitment', { commitmentType: 'ALL' }],
      ['a blank search', { search: '   ' }],
      ['matchInterests switched off', { matchInterests: false }],
    ])('leaves out %s', async (_label, filters) => {
      vi.mocked(api.get).mockResolvedValue({ data: { data: [] } });

      await postingService.getOpenPostings(filters);

      expect(sentParams()).toEqual({});
    });
  });

  it.each([
    ['getPostingById', () => postingService.getPostingById(4), '/postings/4', posting],
    ['getMyPostings', () => postingService.getMyPostings(), '/postings/my', [posting]],
  ])('%s reads %s', async (_name, call, url, payload) => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: payload } });

    await expect(call()).resolves.toEqual(payload);

    expect(api.get).toHaveBeenCalledWith(url);
  });

  it('creates a posting', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: posting } });

    await expect(postingService.createPosting(input)).resolves.toEqual(posting);

    expect(api.post).toHaveBeenCalledWith('/postings', input);
  });

  it('updates a posting', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { data: posting } });

    await expect(postingService.updatePosting(4, input)).resolves.toEqual(posting);

    expect(api.put).toHaveBeenCalledWith('/postings/4', input);
  });

  it('closes a posting', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: posting } });

    await expect(postingService.closePosting(4)).resolves.toEqual(posting);

    expect(api.post).toHaveBeenCalledWith('/postings/4/close');
  });
});
