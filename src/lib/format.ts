import type { ActivityKind, LoanStatus } from '@convex/lib/domain';

import type { ChipTone } from '@/components/ui/primitives';

// Loan dates are calendar dates; format them in UTC so they never shift.
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

export function formatDate(isoDate: string): string {
  return dayFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];

export function timeAgo(timestamp: number, now = Date.now()): string {
  const diff = timestamp - now;
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms) {
      return relative.format(Math.round(diff / ms), unit);
    }
  }
  return 'just now';
}

/** Local calendar date (YYYY-MM-DD) for default form values. */
export function localToday(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export type ActivityItem = {
  kind: ActivityKind;
  recipient?: 'lender' | 'borrower';
  channel?: string;
  occurredAt: number;
};

/**
 * Whose page the event is shown on: one side of the loan (`as`), and the
 * other side's first name, so it reads "You were notified" or "Priya
 * notified" rather than "Lender notified". Admins see it without one.
 */
export type ActivityViewer = { as: 'lender' | 'borrower'; other: string };

/** One automation event, in words. `isProblem` marks what needs a look. */
export function activityLabel(
  item: ActivityItem,
  viewer?: ActivityViewer,
): {
  text: string;
  isProblem: boolean;
} {
  const via = item.channel ? ` by ${item.channel}` : '';
  // Reminders always go to the borrower.
  const recipient =
    item.kind === 'reminder_sent' || item.kind === 'reminder_failed'
      ? 'borrower'
      : item.recipient;
  const isYou = viewer !== undefined && recipient === viewer.as;
  const who = viewer
    ? isYou
      ? 'you'
      : viewer.other
    : recipient === 'lender'
      ? 'lender'
      : 'borrower';
  const Who = isYou ? 'You' : who.charAt(0).toUpperCase() + who.slice(1);
  switch (item.kind) {
    case 'notification_sent':
      return {
        text: isYou ? `You were notified${via}` : `${Who} notified${via}`,
        isProblem: false,
      };
    case 'notification_failed':
      return { text: `Couldn’t notify ${who}`, isProblem: true };
    case 'notification_undeliverable':
      return {
        text: isYou
          ? 'Your account has no verified email'
          : `${Who} has no verified email`,
        isProblem: true,
      };
    case 'reminder_sent':
      return {
        text: viewer
          ? `Overdue reminder sent to ${who}${via}`
          : `Overdue reminder sent${via}`,
        isProblem: false,
      };
    case 'reminder_failed':
      return {
        text: viewer
          ? `Overdue reminder to ${who} failed`
          : 'Overdue reminder failed',
        isProblem: true,
      };
  }
}

export const STATUS_LABEL: Record<LoanStatus, string> = {
  requested: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Withdrawn',
  returned: 'Returned',
};

type Phase = 'pending' | 'upcoming' | 'active' | 'overdue' | 'closed';

/** The one chip a loan shows: what state it is in, today. */
export function loanChip(loan: {
  status: LoanStatus;
  phase: Phase;
  startDate: string;
  endDate: string;
}): { label: string; tone: ChipTone } {
  if (loan.status === 'requested') return { label: 'Pending', tone: 'neutral' };
  if (loan.status === 'approved') {
    if (loan.phase === 'overdue') {
      return {
        label: `Overdue since ${formatDate(loan.endDate)}`,
        tone: 'due',
      };
    }
    if (loan.phase === 'active') {
      return { label: `Out until ${formatDate(loan.endDate)}`, tone: 'out' };
    }
    return { label: `Approved from ${formatDate(loan.startDate)}`, tone: 'in' };
  }
  return { label: STATUS_LABEL[loan.status], tone: 'out' };
}

/** A borrower's record as one line, for the lender deciding. */
export function borrowerRecordLine(record: {
  borrowed: number;
  late: number;
}): string {
  const { borrowed, late } = record;
  if (borrowed === 0) return 'First time borrowing on LendLoop';
  const times = borrowed === 1 ? 'once' : `${borrowed} times`;
  if (late === 0) {
    return borrowed === 1
      ? 'Borrowed once, back on time'
      : `Borrowed ${times}, all back on time`;
  }
  if (borrowed === 1) return 'Borrowed once, and it came back late';
  return `Borrowed ${times}, ${late} came back late`;
}

// Case and accents don't matter: "jose" finds José.
const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Every word of the query appears somewhere in the fields, in any order. */
export function matchesWords(
  query: string,
  fields: (string | null | undefined)[],
): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = fold(fields.filter(Boolean).join(' '));
  return words.every((word) => text.includes(word));
}

export const LOAN_FILTERS = [
  'all',
  'pending',
  'upcoming',
  'out',
  'overdue',
  'returned',
  'closed',
] as const;
export type LoanFilter = (typeof LOAN_FILTERS)[number];

export const LOAN_FILTER_LABELS: Record<LoanFilter, string> = {
  all: 'All',
  pending: 'Pending',
  upcoming: 'Approved',
  out: 'Out now',
  overdue: 'Overdue',
  returned: 'Returned',
  closed: 'Declined or cancelled',
};

/** The admin filter a loan falls under. */
export function loanFilterOf(loan: {
  status: LoanStatus;
  phase: Phase;
}): Exclude<LoanFilter, 'all'> {
  if (loan.status === 'requested') return 'pending';
  if (loan.status === 'returned') return 'returned';
  if (loan.status !== 'approved') return 'closed';
  if (loan.phase === 'overdue') return 'overdue';
  return loan.phase === 'active' ? 'out' : 'upcoming';
}
