import { daysBetween } from '@convex/lib/dates';
import type {
  ActivityKind,
  DeclineReason,
  LoanStatus,
} from '@convex/lib/domain';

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

const inDays = (days: number) =>
  days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;

/** For a borrower: when an approved loan starts, or when it's due back. */
export function dueLine(
  loan: { phase: Phase; startDate: string; endDate: string },
  today: string,
): string | null {
  if (loan.phase === 'upcoming') {
    const days = daysBetween(today, loan.startDate);
    return days <= 1
      ? `Starts ${inDays(days)}`
      : `Starts in ${days} days, ${formatDate(loan.startDate)}`;
  }
  if (loan.phase === 'active') {
    const days = daysBetween(today, loan.endDate);
    return days <= 1
      ? `Due back ${inDays(days)}`
      : `Due back in ${days} days, ${formatDate(loan.endDate)}`;
  }
  if (loan.phase === 'overdue') {
    const days = daysBetween(loan.endDate, today);
    return `Overdue by ${days === 1 ? 'a day' : `${days} days`}`;
  }
  return null;
}

export type TimelineEntry = {
  key: string;
  text: string;
  at: number;
  isProblem: boolean;
};

const DECLINED_BY_SYSTEM: Partial<Record<DeclineReason, string>> = {
  conflict: 'Declined: overlapping dates went to another request',
  listing_removed: 'Declined: the listing was taken down',
};

/** Everything that happened to a loan, newest first, worded for the viewer. */
export function loanTimeline(
  loan: {
    status: LoanStatus;
    declineReason?: DeclineReason;
    requestedAt: number;
    decidedAt?: number;
    returnedAt?: number;
    activity: ActivityItem[];
  },
  viewer?: ActivityViewer,
): TimelineEntry[] {
  const lender =
    viewer?.as === 'lender' ? 'You' : viewer ? viewer.other : 'The lender';
  const borrower =
    viewer?.as === 'borrower' ? 'You' : viewer ? viewer.other : 'The borrower';
  const entries: TimelineEntry[] = [
    {
      key: 'requested',
      text: `${borrower} asked to borrow it`,
      at: loan.requestedAt,
      isProblem: false,
    },
  ];
  if (loan.decidedAt !== undefined) {
    const decided =
      loan.status === 'cancelled'
        ? `${borrower} withdrew the request`
        : loan.status === 'declined'
          ? (DECLINED_BY_SYSTEM[loan.declineReason ?? 'owner_declined'] ??
            `${lender} declined`)
          : `${lender} approved`;
    entries.push({
      key: 'decided',
      text: decided,
      at: loan.decidedAt,
      isProblem: false,
    });
  }
  if (loan.returnedAt !== undefined) {
    entries.push({
      key: 'returned',
      text: 'Marked returned',
      at: loan.returnedAt,
      isProblem: false,
    });
  }
  for (const item of loan.activity) {
    const label = activityLabel(item, viewer);
    entries.push({
      key: `${item.kind}-${item.occurredAt}`,
      text: label.text,
      at: item.occurredAt,
      isProblem: label.isProblem,
    });
  }
  return entries.sort((a, b) => b.at - a.at);
}
