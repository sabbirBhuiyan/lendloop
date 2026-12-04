import { describe, expect, it } from 'vitest';

import { addDays } from '../../convex/lib/dates';
import { dateToIso, isoToDate } from './calendar-dates';
import {
  activityLabel,
  borrowerRecordLine,
  dueLine,
  formatDate,
  loanFilterOf,
  loanTimeline,
  matchesWords,
  timeAgo,
} from './format';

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

describe('automation activity, worded for whoever is looking', () => {
  const at = Date.UTC(2026, 11, 1);
  const toLender = {
    kind: 'notification_sent',
    recipient: 'lender',
    channel: 'email',
    occurredAt: at,
  } as const;
  const reminder = {
    kind: 'reminder_sent',
    channel: 'email',
    occurredAt: at,
  } as const;
  const asLender = { as: 'lender', other: 'Tess' } as const;
  const asBorrower = { as: 'borrower', other: 'Priya' } as const;

  it('says "you" to the person it was sent to, and names the other side', () => {
    expect(activityLabel(toLender, asLender).text).toBe(
      'You were notified by email',
    );
    expect(activityLabel(toLender, asBorrower).text).toBe(
      'Priya notified by email',
    );
    expect(activityLabel(reminder, asBorrower).text).toBe(
      'Overdue reminder sent to you by email',
    );
    expect(activityLabel(reminder, asLender).text).toBe(
      'Overdue reminder sent to Tess by email',
    );
  });

  it('keeps problems flagged on both sides', () => {
    const failed = { ...toLender, kind: 'notification_failed' } as const;
    expect(activityLabel(failed, asBorrower)).toEqual({
      text: 'Couldn’t notify Priya',
      isProblem: true,
    });
    const noEmail = {
      ...toLender,
      kind: 'notification_undeliverable',
    } as const;
    expect(activityLabel(noEmail, asLender)).toEqual({
      text: 'Your account has no verified email',
      isProblem: true,
    });
  });

  it('uses roles, not names, on the admin page', () => {
    expect(activityLabel(toLender).text).toBe('Lender notified by email');
    expect(
      activityLabel({ ...toLender, kind: 'notification_failed' }).text,
    ).toBe('Couldn’t notify lender');
    expect(activityLabel(reminder).text).toBe('Overdue reminder sent by email');
  });
});

describe('borrower record, in a line', () => {
  it('reads plainly for every case', () => {
    expect(borrowerRecordLine({ borrowed: 0, late: 0 })).toBe(
      'First time borrowing on LendLoop',
    );
    expect(borrowerRecordLine({ borrowed: 1, late: 0 })).toBe(
      'Borrowed once, back on time',
    );
    expect(borrowerRecordLine({ borrowed: 5, late: 0 })).toBe(
      'Borrowed 5 times, all back on time',
    );
    expect(borrowerRecordLine({ borrowed: 1, late: 1 })).toBe(
      'Borrowed once, and it came back late',
    );
    expect(borrowerRecordLine({ borrowed: 5, late: 2 })).toBe(
      'Borrowed 5 times, 2 came back late',
    );
  });
});

describe('admin search and filters', () => {
  it('matches every word in any order, ignoring case and accents', () => {
    const fields = ['Stand mixer', 'José', 'Priya'];
    expect(matchesWords('mixer jose', fields)).toBe(true);
    expect(matchesWords('  PRI  stand ', fields)).toBe(true);
    expect(matchesWords('mixer tess', fields)).toBe(false);
    expect(matchesWords('', fields)).toBe(true);
    expect(matchesWords('x', [null, undefined])).toBe(false);
  });

  it('puts each loan under one status filter', () => {
    expect(loanFilterOf({ status: 'requested', phase: 'pending' })).toBe(
      'pending',
    );
    expect(loanFilterOf({ status: 'approved', phase: 'upcoming' })).toBe(
      'upcoming',
    );
    expect(loanFilterOf({ status: 'approved', phase: 'active' })).toBe('out');
    expect(loanFilterOf({ status: 'approved', phase: 'overdue' })).toBe(
      'overdue',
    );
    expect(loanFilterOf({ status: 'returned', phase: 'closed' })).toBe(
      'returned',
    );
    expect(loanFilterOf({ status: 'declined', phase: 'closed' })).toBe(
      'closed',
    );
    expect(loanFilterOf({ status: 'cancelled', phase: 'closed' })).toBe(
      'closed',
    );
  });
});

describe('My requests wording', () => {
  const today = '2026-06-10';
  const loan = (
    phase: 'upcoming' | 'active' | 'overdue' | 'closed',
    startDate: string,
    endDate: string,
  ) => ({ phase, startDate, endDate });

  it('says when a loan starts or is due back', () => {
    expect(dueLine(loan('upcoming', '2026-06-11', '2026-06-12'), today)).toBe(
      'Starts tomorrow',
    );
    expect(dueLine(loan('upcoming', '2026-06-15', '2026-06-16'), today)).toBe(
      'Starts in 5 days, 15 Jun',
    );
    expect(dueLine(loan('active', '2026-06-08', '2026-06-10'), today)).toBe(
      'Due back today',
    );
    expect(dueLine(loan('active', '2026-06-08', '2026-06-11'), today)).toBe(
      'Due back tomorrow',
    );
    expect(dueLine(loan('active', '2026-06-08', '2026-06-13'), today)).toBe(
      'Due back in 3 days, 13 Jun',
    );
    expect(dueLine(loan('overdue', '2026-06-01', '2026-06-09'), today)).toBe(
      'Overdue by a day',
    );
    expect(dueLine(loan('overdue', '2026-06-01', '2026-06-05'), today)).toBe(
      'Overdue by 5 days',
    );
    expect(
      dueLine(loan('closed', '2026-06-01', '2026-06-05'), today),
    ).toBeNull();
  });

  it('tells a loan’s story newest first, for whoever is looking', () => {
    const story = {
      status: 'returned' as const,
      requestedAt: 1,
      decidedAt: 3,
      returnedAt: 5,
      activity: [
        {
          kind: 'notification_sent' as const,
          recipient: 'lender' as const,
          channel: 'email',
          occurredAt: 2,
        },
      ],
    };
    expect(
      loanTimeline(story, { as: 'borrower', other: 'Maya' }).map((e) => e.text),
    ).toEqual([
      'Marked returned',
      'Maya approved',
      'Maya notified by email',
      'You asked to borrow it',
    ]);
    expect(
      loanTimeline(story, { as: 'lender', other: 'Sam' }).map((e) => e.text)[1],
    ).toBe('You approved');
    const conflict = {
      status: 'declined' as const,
      declineReason: 'conflict' as const,
      requestedAt: 1,
      decidedAt: 2,
      activity: [],
    };
    expect(
      loanTimeline(conflict, { as: 'borrower', other: 'Maya' })[0]?.text,
    ).toBe('Declined: overlapping dates went to another request');
    const withdrawn = {
      status: 'cancelled' as const,
      requestedAt: 1,
      decidedAt: 2,
      activity: [],
    };
    expect(
      loanTimeline(withdrawn, { as: 'lender', other: 'Sam' })[0]?.text,
    ).toBe('Sam withdrew the request');
  });
});
