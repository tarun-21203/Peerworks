import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatCalendarDate,
  formatCommitmentType,
  formatCompensation,
  formatRelativeTime,
  getDomainColor,
  localIsoDate,
} from './formatters';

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

describe('formatRelativeTime', () => {
  const now = new Date('2026-12-07T12:00:00Z');

  afterEach(() => {
    vi.useRealTimers();
  });

  function ago(ms: number): string {
    return new Date(now.getTime() - ms).toISOString();
  }

  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  it.each([
    [30_000, 'Just now'],
    [5 * MINUTE, '5m ago'],
    [3 * HOUR, '3h ago'],
    [DAY, '1 day ago'],
    [4 * DAY, '4 days ago'],
    [7 * DAY, '1 week ago'],
    [20 * DAY, '2 weeks ago'],
    [32 * DAY, '1 month ago'],
    [70 * DAY, '2 months ago'],
  ])('describes %i ms ago as %j', (elapsed, text) => {
    vi.useFakeTimers({ now });

    expect(formatRelativeTime(ago(elapsed))).toBe(text);
  });
});

describe('formatCommitmentType', () => {
  it.each([
    ['PART_TIME', 'Part-time'],
    ['FLEXIBLE', 'Flexible'],
    ['ONE_TIME', 'One-time'],
    ['Seasonal', 'Seasonal'],
    ['', 'Part-time'],
  ])('labels %j as %j', (type, label) => {
    expect(formatCommitmentType(type)).toBe(label);
  });
});

describe('formatCompensation', () => {
  // One-time postings are a flat fee; the rest are hourly. Cents only when non-zero.
  it.each([
    [200, 'ONE_TIME', false, '$200 flat'],
    [200, 'ONE_TIME', true, '$200 flat fee'],
    [22.5, 'PART_TIME', false, '$22.50/hr'],
    [22.5, 'FLEXIBLE', true, '$22.50 per hour'],
  ] as const)('formats %d for %s (long: %s) as %j', (amount, type, long, text) => {
    expect(formatCompensation(amount, type, long)).toBe(text);
  });
});

describe('getDomainColor', () => {
  it('gives each known domain its own colours and a neutral fallback', () => {
    const domains = ['Software', 'Data Science', 'Design', 'Tutoring', 'Research', 'Cooking'];
    const colours = domains.map((domain) => getDomainColor(domain).iconColor);

    expect(new Set(colours).size).toBe(domains.length);
  });

  it('matches domains by keyword, case ignored', () => {
    expect(getDomainColor('WEB development')).toEqual(getDomainColor('Software'));
    expect(getDomainColor('UX research')).toEqual(getDomainColor('Design'));
  });
});

describe('formatCalendarDate', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // The API date is a calendar day; read as UTC midnight it would show the 19th west of UTC.
  it('keeps the calendar day in a time zone west of UTC', () => {
    vi.stubEnv('TZ', 'America/Halifax');

    const shown = formatCalendarDate('2026-12-20');

    expect(shown).toMatch(/\b20\b/);
    expect(shown).toMatch(/2026/);
    expect(shown).not.toMatch(/\b19\b/);
  });
});
