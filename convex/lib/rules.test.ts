import { describe, expect, it } from 'vitest';

import { addDays, daysBetween, isIsoDate, todayIn } from './dates';
import {
  canTransition,
  clashingLoan,
  loanPhase,
  occupiedPeriod,
  periodsOverlap,
  toolAvailability,
  validateRequestedPeriod,
} from './loanRules';
import {
  canCancelLoan,
  canDecideLoan,
  canManageTool,
  canMarkReturned,
  canRequestTool,
  canViewLoan,
} from './policy';

const TODAY = '2026-06-10';

describe('dates', () => {
  it.each([
    ['2026-02-28', true],
    ['2026-02-29', false],
    ['2028-02-29', true],
    ['2026-13-01', false],
    ['2026-1-01', false],
    ['not-a-date', false],
  ])('isIsoDate(%s) = %s', (value, expected) => {
    expect(isIsoDate(value)).toBe(expected);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-06-01', '2026-06-10')).toBe(9);
  });

  it('evaluates "today" in the configured time zone', () => {
    const instant = Date.UTC(2026, 5, 10, 23, 30); // 23:30 UTC
    expect(todayIn('UTC', instant)).toBe('2026-06-10');
    expect(todayIn('Asia/Dhaka', instant)).toBe('2026-06-11');
    expect(todayIn('America/Los_Angeles', instant)).toBe('2026-06-10');
  });
});

describe('validateRequestedPeriod', () => {
  it.each([
    [{ startDate: TODAY, endDate: TODAY }, true],
    [{ startDate: TODAY, endDate: addDays(TODAY, 29) }, true],
    [{ startDate: TODAY, endDate: addDays(TODAY, 30) }, false], // 31 days
    [{ startDate: addDays(TODAY, -1), endDate: TODAY }, false], // past
    [{ startDate: addDays(TODAY, 3), endDate: addDays(TODAY, 2) }, false], // reversed
    [{ startDate: addDays(TODAY, 91), endDate: addDays(TODAY, 92) }, false], // too far
    [{ startDate: '2026-02-30', endDate: '2026-03-01' }, false], // invalid
  ])('%o -> ok=%s', (period, ok) => {
    expect(validateRequestedPeriod(period, TODAY).ok).toBe(ok);
  });
});

describe('periodsOverlap (inclusive)', () => {
  const base = { startDate: '2026-06-10', endDate: '2026-06-12' };
  it.each([
    [{ startDate: '2026-06-12', endDate: '2026-06-14' }, true], // shares last day
    [{ startDate: '2026-06-08', endDate: '2026-06-10' }, true], // shares first day
    [{ startDate: '2026-06-11', endDate: '2026-06-11' }, true], // inside
    [{ startDate: '2026-06-01', endDate: '2026-06-30' }, true], // contains
    [{ startDate: '2026-06-13', endDate: '2026-06-15' }, false],
    [{ startDate: '2026-06-01', endDate: '2026-06-09' }, false],
  ])('%o -> %s', (other, expected) => {
    expect(periodsOverlap(base, other)).toBe(expected);
    expect(periodsOverlap(other, base)).toBe(expected);
  });
});

describe('a loan that has not come back', () => {
  const late = { startDate: '2026-06-01', endDate: '2026-06-05' }; // due 5 Jun
  const onTime = { startDate: '2026-06-08', endDate: '2026-06-12' };

  it('holds the tool through today until it is marked returned', () => {
    expect(occupiedPeriod(late, TODAY)).toEqual({
      startDate: '2026-06-01',
      endDate: TODAY,
    });
    expect(occupiedPeriod(onTime, TODAY)).toBe(onTime);
  });

  it('clashes with any request that includes today, not with later ones', () => {
    const today = { startDate: TODAY, endDate: addDays(TODAY, 1) };
    const tomorrow = {
      startDate: addDays(TODAY, 1),
      endDate: addDays(TODAY, 2),
    };
    expect(clashingLoan([late], today, TODAY)).toBe(late);
    expect(clashingLoan([late], tomorrow, TODAY)).toBeUndefined();
    // Its booked dates alone would have let both through.
    expect(periodsOverlap(late, today)).toBe(false);
  });
});

describe('loan state machine', () => {
  it.each([
    ['requested', 'approved', true],
    ['requested', 'declined', true],
    ['requested', 'cancelled', true],
    ['requested', 'returned', false],
    ['approved', 'returned', true],
    ['approved', 'declined', false],
    ['approved', 'cancelled', false],
    ['declined', 'approved', false],
    ['returned', 'approved', false],
    ['cancelled', 'approved', false],
  ] as const)('%s -> %s = %s', (from, to, allowed) => {
    expect(canTransition(from, to)).toBe(allowed);
  });

  it('derives the phase of an approved loan from today', () => {
    const loan = {
      status: 'approved' as const,
      startDate: '2026-06-08',
      endDate: '2026-06-12',
    };
    expect(loanPhase(loan, '2026-06-07')).toBe('upcoming');
    expect(loanPhase(loan, '2026-06-08')).toBe('active');
    expect(loanPhase(loan, '2026-06-12')).toBe('active');
    expect(loanPhase(loan, '2026-06-13')).toBe('overdue');
    expect(loanPhase({ ...loan, status: 'returned' }, '2026-06-13')).toBe(
      'closed',
    );
  });
});

describe('toolAvailability', () => {
  it('is available with no approved loans', () => {
    expect(toolAvailability([], TODAY)).toEqual({ state: 'available' });
  });
  it('is on loan during an approved period and flags overdue', () => {
    expect(
      toolAvailability(
        [{ startDate: '2026-06-09', endDate: '2026-06-11' }],
        TODAY,
      ),
    ).toEqual({ state: 'on_loan', until: '2026-06-11', isOverdue: false });
    expect(
      toolAvailability(
        [{ startDate: '2026-06-01', endDate: '2026-06-05' }],
        TODAY,
      ),
    ).toEqual({ state: 'on_loan', until: '2026-06-05', isOverdue: true });
  });
  it('reports the next booking when currently free', () => {
    expect(
      toolAvailability(
        [
          { startDate: '2026-06-20', endDate: '2026-06-21' },
          { startDate: '2026-06-15', endDate: '2026-06-16' },
        ],
        TODAY,
      ),
    ).toEqual({ state: 'available', nextBookedFrom: '2026-06-15' });
  });
});

describe('authorization policy', () => {
  const owner = { _id: 'owner', role: 'user' as const };
  const borrower = { _id: 'borrower', role: 'user' as const };
  const stranger = { _id: 'stranger', role: 'user' as const };
  const admin = { _id: 'admin', role: 'admin' as const };
  const tool = { ownerId: 'owner' };
  const loan = { ownerId: 'owner', borrowerId: 'borrower' };

  it('only the owner manages a listing (admins remove, they do not edit)', () => {
    expect(canManageTool(owner, tool)).toBe(true);
    expect(canManageTool(stranger, tool)).toBe(false);
    expect(canManageTool(admin, tool)).toBe(false);
  });

  it('nobody can borrow their own tool', () => {
    expect(canRequestTool(owner, tool)).toBe(false);
    expect(canRequestTool(stranger, tool)).toBe(true);
  });

  it('only the lender decides; only the borrower cancels', () => {
    expect(canDecideLoan(owner, loan)).toBe(true);
    expect(canDecideLoan(borrower, loan)).toBe(false);
    expect(canDecideLoan(admin, loan)).toBe(false);
    expect(canCancelLoan(borrower, loan)).toBe(true);
    expect(canCancelLoan(owner, loan)).toBe(false);
  });

  it('lender or admin marks returned, never the borrower', () => {
    expect(canMarkReturned(owner, loan)).toBe(true);
    expect(canMarkReturned(admin, loan)).toBe(true);
    expect(canMarkReturned(borrower, loan)).toBe(false);
    expect(canMarkReturned(stranger, loan)).toBe(false);
  });

  it('loans are visible to the two parties and admins only', () => {
    expect(canViewLoan(owner, loan)).toBe(true);
    expect(canViewLoan(borrower, loan)).toBe(true);
    expect(canViewLoan(admin, loan)).toBe(true);
    expect(canViewLoan(stranger, loan)).toBe(false);
  });
});
