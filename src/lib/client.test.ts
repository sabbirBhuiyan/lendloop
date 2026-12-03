import { describe, expect, it } from 'vitest';

import { addDays } from '../../convex/lib/dates';
import { dateToIso, isoToDate } from './calendar-dates';
import { formatDate, timeAgo } from './format';

describe('calendar dates (date picker <-> loan dates)', () => {
  it('round-trips every day for three years, leap day included', () => {
    let iso = '2026-01-01';
    while (iso <= '2028-12-31') {
      expect(dateToIso(isoToDate(iso))).toBe(iso);
      iso = addDays(iso, 1);
    }
    expect(dateToIso(isoToDate('2028-02-29'))).toBe('2028-02-29');
  });

  it('builds local midnight, never a UTC instant that can slip a day', () => {
    const date = isoToDate('2026-12-05');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 11, 5,
    ]);
    expect(date.getHours()).toBe(0);
  });
});

describe('formatting', () => {
  it('shows calendar dates the same in every time zone', () => {
    expect(formatDate('2026-12-05')).toBe('5 Dec');
    expect(formatDate('2027-01-01')).toBe('1 Jan');
  });

  it('describes recent times in words', () => {
    const now = Date.UTC(2026, 5, 10, 12);
    expect(timeAgo(now - 20_000, now)).toBe('just now');
    expect(timeAgo(now - 5 * 60_000, now)).toBe('5 minutes ago');
    expect(timeAgo(now - 3 * 3_600_000, now)).toBe('3 hours ago');
    expect(timeAgo(now - 86_400_000, now)).toBe('yesterday');
  });
});
