import type { ActivityKind, LoanStatus } from '@convex/lib/domain';

// Loan dates are calendar dates; format them in UTC so they never shift.
const dayFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const dayYearFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatDate(isoDate: string, withYear = false): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return (withYear ? dayYearFormat : dayFormat).format(date);
}

export function formatPeriod(start: string, end: string): string {
  return start === end
    ? formatDate(start)
    : `${formatDate(start)} – ${formatDate(end)}`;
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
    if (Math.abs(diff) >= ms)
      return relative.format(Math.round(diff / ms), unit);
  }
  return 'just now';
}

/** Local calendar date (YYYY-MM-DD) for default form values. */
export function localToday(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function activityLabel(item: {
  kind: ActivityKind;
  recipient?: 'lender' | 'borrower';
  channel?: string;
}): { text: string; tone: 'green' | 'red' | 'amber' } {
  const who = item.recipient === 'lender' ? 'Lender' : 'Borrower';
  const via = item.channel ? ` by ${item.channel}` : '';
  switch (item.kind) {
    case 'notification_sent':
      return { text: `${who} notified${via}`, tone: 'green' };
    case 'notification_failed':
      return { text: `Couldn’t notify ${who.toLowerCase()}`, tone: 'red' };
    case 'notification_undeliverable':
      return { text: `${who} has no verified email`, tone: 'amber' };
    case 'reminder_sent':
      return { text: `Overdue reminder sent${via}`, tone: 'amber' };
    case 'reminder_failed':
      return { text: 'Overdue reminder failed', tone: 'red' };
  }
}

export const STATUS_TONE: Record<
  LoanStatus,
  'neutral' | 'green' | 'amber' | 'red' | 'blue'
> = {
  requested: 'blue',
  approved: 'green',
  declined: 'red',
  cancelled: 'neutral',
  returned: 'neutral',
};
