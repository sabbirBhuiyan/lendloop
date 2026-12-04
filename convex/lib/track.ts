/** Track records as totals only: never who, which tool, or when. */
import type { DeclineReason, LoanStatus } from './domain';

type TrackLoan = {
  _id: string;
  _creationTime: number;
  status: LoanStatus;
  startDate: string;
  endDate: string;
  /** Calendar date it came back, in the community's zone. */
  returnedOn?: string;
  decidedAt?: number;
  declineReason?: DeclineReason;
};

/** A loan counts once the tool has actually gone out. */
function wentOut(loan: TrackLoan, today: string): boolean {
  return (
    loan.status === 'returned' ||
    (loan.status === 'approved' && loan.startDate <= today)
  );
}

/** Back after its end date, or still out past it. */
function wasLate(loan: TrackLoan, today: string): boolean {
  if (loan.status === 'returned') {
    return loan.returnedOn !== undefined && loan.returnedOn > loan.endDate;
  }
  return loan.status === 'approved' && loan.endDate < today;
}

/** As a borrower: loans that went out, and how many of those were late. */
export function borrowingRecord(
  loans: TrackLoan[],
  today: string,
  /** The request being decided, which isn't part of its own record. */
  exceptLoanId?: string,
): { borrowed: number; late: number } {
  let borrowed = 0;
  let late = 0;
  for (const loan of loans) {
    if (loan._id === exceptLoanId || !wentOut(loan, today)) continue;
    borrowed++;
    if (wasLate(loan, today)) late++;
  }
  return { borrowed, late };
}

export type AnswerSpeed = 'hour' | 'few_hours' | 'day';

const HOUR = 3_600_000;
/** Fewer answers than this say nothing about a habit. */
const MIN_ANSWERS = 3;

/**
 * As a lender: loans that went out, and the median time to answer. Speed is
 * null if slower than a day or too few answers; system declines don't count.
 */
export function lendingRecord(
  loans: TrackLoan[],
  today: string,
): { lent: number; answers: AnswerSpeed | null } {
  const waits: number[] = [];
  let lent = 0;
  for (const loan of loans) {
    if (wentOut(loan, today)) lent++;
    const isTheirAnswer =
      loan.status === 'approved' ||
      loan.status === 'returned' ||
      (loan.status === 'declined' && loan.declineReason === 'owner_declined');
    if (isTheirAnswer && loan.decidedAt !== undefined) {
      waits.push(Math.max(0, loan.decidedAt - loan._creationTime));
    }
  }
  if (waits.length < MIN_ANSWERS) return { lent, answers: null };
  waits.sort((a, b) => a - b);
  const middle = Math.floor(waits.length / 2);
  const median =
    waits.length % 2 ? waits[middle] : (waits[middle - 1] + waits[middle]) / 2;
  const answers: AnswerSpeed | null =
    median <= HOUR
      ? 'hour'
      : median <= 6 * HOUR
        ? 'few_hours'
        : median <= 24 * HOUR
          ? 'day'
          : null;
  return { lent, answers };
}
