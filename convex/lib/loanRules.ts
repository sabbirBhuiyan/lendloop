/**
 * Pure loan rules: no database, no clock. Every function takes `today`
 * explicitly so behaviour is deterministic and table-testable.
 */
import { addDays, daysBetween, isIsoDate } from './dates';
import { LIMITS, type LoanStatus } from './domain';

export type Period = { startDate: string; endDate: string };

export type RuleResult = { ok: true } | { ok: false; message: string };

export function validateRequestedPeriod(
  period: Period,
  today: string,
): RuleResult {
  const { startDate, endDate } = period;
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    return { ok: false, message: 'Dates must be valid calendar dates.' };
  }
  if (startDate < today) {
    return { ok: false, message: 'The start date cannot be in the past.' };
  }
  if (endDate < startDate) {
    return {
      ok: false,
      message: 'The end date must be on or after the start date.',
    };
  }
  if (startDate > addDays(today, LIMITS.maxAdvanceDays)) {
    return {
      ok: false,
      message: `Requests can start at most ${LIMITS.maxAdvanceDays} days ahead.`,
    };
  }
  if (loanLengthDays(period) > LIMITS.maxLoanDays) {
    return {
      ok: false,
      message: `A loan can last at most ${LIMITS.maxLoanDays} days.`,
    };
  }
  return { ok: true };
}

/** Inclusive day count: a same-day loan is 1 day. */
export function loanLengthDays(period: Period): number {
  return daysBetween(period.startDate, period.endDate) + 1;
}

/** Inclusive overlap: lending ends and starts on the same day conflict. */
export function periodsOverlap(a: Period, b: Period): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/**
 * The days an approved loan actually holds the tool. A loan that ran past
 * its end date without being marked returned still has it, so it holds the
 * tool through today: nobody can be lent something that hasn't come back.
 */
export function occupiedPeriod(loan: Period, today: string): Period {
  return loan.endDate < today
    ? { startDate: loan.startDate, endDate: today }
    : loan;
}

/** The approved loan that holds the tool on any of these days, if one does. */
export function clashingLoan<T extends Period>(
  approvedLoans: readonly T[],
  period: Period,
  today: string,
): T | undefined {
  return approvedLoans.find((loan) =>
    periodsOverlap(occupiedPeriod(loan, today), period),
  );
}

const TRANSITIONS: Record<LoanStatus, readonly LoanStatus[]> = {
  requested: ['approved', 'declined', 'cancelled'],
  approved: ['returned'],
  declined: [],
  cancelled: [],
  returned: [],
};

export function canTransition(from: LoanStatus, to: LoanStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export type LoanPhase =
  'pending' | 'upcoming' | 'active' | 'overdue' | 'closed';

export function loanPhase(
  loan: Period & { status: LoanStatus },
  today: string,
): LoanPhase {
  switch (loan.status) {
    case 'requested':
      return 'pending';
    case 'approved':
      if (loan.startDate > today) return 'upcoming';
      if (loan.endDate < today) return 'overdue';
      return 'active';
    case 'declined':
    case 'cancelled':
    case 'returned':
      return 'closed';
  }
}

export function daysOverdue(endDate: string, today: string): number {
  return Math.max(0, daysBetween(endDate, today));
}

export type Availability =
  | { state: 'available'; nextBookedFrom?: string }
  | { state: 'on_loan'; until: string; isOverdue: boolean };

/** Derive a tool's availability from its approved (unreturned) loans. */
export function toolAvailability(
  approvedLoans: readonly Period[],
  today: string,
): Availability {
  const current = approvedLoans.find((loan) => loan.startDate <= today);
  if (current) {
    return {
      state: 'on_loan',
      until: current.endDate,
      isOverdue: current.endDate < today,
    };
  }
  const upcoming = approvedLoans
    .map((loan) => loan.startDate)
    .filter((start) => start > today)
    .sort();
  return upcoming.length > 0
    ? { state: 'available', nextBookedFrom: upcoming[0] }
    : { state: 'available' };
}

/** Idempotency key for "remind borrower about this loan on this day". */
export function reminderKeyFor(loanId: string, date: string): string {
  return `${loanId}:${date}`;
}
