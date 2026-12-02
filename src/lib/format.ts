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

/** One automation event, in words. `isProblem` marks what needs a look. */
export function activityLabel(item: ActivityItem): {
  text: string;
  isProblem: boolean;
} {
  const who = item.recipient === 'lender' ? 'Lender' : 'Borrower';
  const via = item.channel ? ` by ${item.channel}` : '';
  switch (item.kind) {
    case 'notification_sent':
      return { text: `${who} notified${via}`, isProblem: false };
    case 'notification_failed':
      return { text: `Couldn’t notify ${who.toLowerCase()}`, isProblem: true };
    case 'notification_undeliverable':
      return { text: `${who} has no verified email`, isProblem: true };
    case 'reminder_sent':
      return { text: `Overdue reminder sent${via}`, isProblem: false };
    case 'reminder_failed':
      return { text: 'Overdue reminder failed', isProblem: true };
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
