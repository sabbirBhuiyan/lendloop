import { describe, expect, it } from 'vitest';

import { borrowingRecord, lendingRecord } from './track';

const HOUR = 3_600_000;
const today = '2026-06-20';
let next = 0;
function loan(fields: Partial<Parameters<typeof borrowingRecord>[0][number]>) {
  next++;
  return {
    _id: `loan${next}`,
    _creationTime: 0,
    status: 'returned' as const,
    startDate: '2026-06-01',
    endDate: '2026-06-03',
    returnedOn: '2026-06-03',
    ...fields,
  };
}

describe('borrowing record', () => {
  it('counts loans that went out, and which came back late', () => {
    const record = borrowingRecord(
      [
        loan({}), // back on the day it was due
        loan({ returnedOn: '2026-06-05' }), // two days late
        loan({
          status: 'approved',
          startDate: '2026-06-18',
          endDate: '2026-06-19',
        }), // still out, due yesterday
        loan({
          status: 'approved',
          startDate: '2026-06-19',
          endDate: '2026-06-22',
        }), // out, not due yet
        loan({
          status: 'approved',
          startDate: '2026-06-25',
          endDate: '2026-06-26',
        }), // not collected yet
        loan({ status: 'requested' }),
        loan({ status: 'declined' }),
        loan({ status: 'cancelled' }),
      ],
      today,
    );
    expect(record).toEqual({ borrowed: 4, late: 2 });
  });

  it('leaves out the request being decided', () => {
    const pending = loan({ status: 'approved', startDate: '2026-06-01' });
    expect(borrowingRecord([pending], today, pending._id)).toEqual({
      borrowed: 0,
      late: 0,
    });
  });
});

describe('lending record', () => {
  const answered = (hours: number, fields = {}) =>
    loan({ _creationTime: 0, decidedAt: hours * HOUR, ...fields });

  it('reports a quick habit from the median answer', () => {
    const record = lendingRecord(
      [answered(0.5), answered(2), answered(3), answered(40)],
      today,
    );
    expect(record).toEqual({ lent: 4, answers: 'few_hours' });
  });

  it('says nothing about speed with too few answers, or a slow habit', () => {
    expect(lendingRecord([answered(0.2), answered(0.3)], today).answers).toBe(
      null,
    );
    expect(
      lendingRecord([answered(30), answered(40), answered(50)], today).answers,
    ).toBe(null);
  });

  it('ignores declines the system made, and counts only loans that went out', () => {
    const record = lendingRecord(
      [
        answered(0.1, { status: 'declined', declineReason: 'conflict' }),
        answered(0.1, { status: 'declined', declineReason: 'listing_removed' }),
        answered(0.5, { status: 'declined', declineReason: 'owner_declined' }),
        answered(0.5),
        answered(0.5, { status: 'cancelled' }),
      ],
      today,
    );
    expect(record).toEqual({ lent: 1, answers: null });
  });
});
