import { afterEach, describe, expect, it, vi } from 'vitest';
import { localIsoDate } from './formatters';

describe('localIsoDate', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // US-32 review: a Halifax evening is already tomorrow in UTC; "today" must stay the local day.
  it('gives the local calendar day, not the UTC one', () => {
    vi.stubEnv('TZ', 'America/Halifax');
    const halifaxEvening = new Date(2026, 10, 16, 23, 30);

    expect(halifaxEvening.toISOString().slice(0, 10)).toBe('2026-11-17');
    expect(localIsoDate(halifaxEvening)).toBe('2026-11-16');
  });

  it('pads single-digit months and days', () => {
    expect(localIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
