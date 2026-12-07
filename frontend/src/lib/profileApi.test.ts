import { afterEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  addCustomTag,
  createProfile,
  fetchMyProfile,
  fetchTagOptions,
  updateProfile,
  validateProfile,
  validateTagName,
} from './profileApi';
import { apiError } from '../test/apiErrors';

vi.mock('./api', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const input = { name: 'Sam', department: 'Computer Science', bio: '', interestIds: [1], skillIds: [] };

describe('profileApi', () => {
  afterEach(() => vi.resetAllMocks());

  describe('fetchMyProfile', () => {
    it('returns the profile', async () => {
      vi.mocked(api.get).mockResolvedValue({ data: { name: 'Sam' } });

      await expect(fetchMyProfile()).resolves.toEqual({ name: 'Sam' });
      expect(api.get).toHaveBeenCalledWith('/profile/me');
    });

    // US-04: a student without a profile is sent to create one, not shown an error.
    it('returns null when the student has no profile yet', async () => {
      vi.mocked(api.get).mockRejectedValue(apiError(404, { message: 'Not found' }));

      await expect(fetchMyProfile()).resolves.toBeNull();
    });

    it('passes on any other error', async () => {
      vi.mocked(api.get).mockRejectedValue(apiError(500, { message: 'Server error' }));

      await expect(fetchMyProfile()).rejects.toBeDefined();
    });
  });

  it('reads the tag options', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { interests: [], skills: [] } });

    await expect(fetchTagOptions()).resolves.toEqual({ interests: [], skills: [] });
    expect(api.get).toHaveBeenCalledWith('/tags');
  });

  it('adds a custom tag of the given kind', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 9, name: 'Rust' } });

    await expect(addCustomTag('skills', 'Rust')).resolves.toEqual({ id: 9, name: 'Rust' });
    expect(api.post).toHaveBeenCalledWith('/tags/skills', { name: 'Rust' });
  });

  it('creates and updates the profile', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { name: 'Sam' } });
    vi.mocked(api.put).mockResolvedValue({ data: { name: 'Sam' } });

    await createProfile(input);
    await updateProfile(input);

    expect(api.post).toHaveBeenCalledWith('/profile', input);
    expect(api.put).toHaveBeenCalledWith('/profile/me', input);
  });

  // US-06 AC2: the same tag-name rules the backend enforces.
  describe('validateTagName', () => {
    it.each([
      ['', 'Enter a tag name'],
      ['   ', 'Enter a tag name'],
      ['x'.repeat(51), 'Tag name must be 50 characters or fewer'],
      ['Rust<script>', "Use letters, numbers, spaces and & + # . / ( ) ' - only"],
    ])('rejects %j', (name, message) => {
      expect(validateTagName(name)).toBe(message);
    });

    it.each(['C#', 'UI/UX design', "Rock 'n' roll", 'x'.repeat(50)])('accepts %j', (name) => {
      expect(validateTagName(name)).toBe('');
    });
  });

  // US-04 AC2: name, department and one interest are required.
  describe('validateProfile', () => {
    it('accepts a complete profile', () => {
      expect(validateProfile(input)).toEqual({});
    });

    it('names every missing field', () => {
      expect(validateProfile({ ...input, name: ' ', department: '', interestIds: [] })).toEqual({
        name: 'Name is required',
        department: 'Department is required',
        interestIds: 'Choose at least one interest tag',
      });
    });
  });
});
