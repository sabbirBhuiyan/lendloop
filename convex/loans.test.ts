import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { createPerson, newTest, sampleTool, type Person } from './test.setup';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-10T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

async function scenario() {
  const t = newTest();
  const lender = await createPerson(t, 'Maya');
  const borrower = await createPerson(t, 'Sam');
  const stranger = await createPerson(t, 'Eve');
  const admin = await createPerson(t, 'Ada', { role: 'admin' });
  const toolId = await lender.as.mutation(api.tools.create, sampleTool);
  const requestAs = (
    person: Person,
    startDate = '2026-06-12',
    endDate = '2026-06-14',
  ) => person.as.mutation(api.loans.request, { toolId, startDate, endDate });
  const outbox = () => t.run((ctx) => ctx.db.query('outbox').collect());
  return { t, lender, borrower, stranger, admin, toolId, requestAs, outbox };
}

describe('borrow requests', () => {
  it('creates a request and queues a notification for the lender only', async () => {
    const { borrower, requestAs, outbox } = await scenario();
    const loanId = await requestAs(borrower);

    const events = await outbox();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'loan.requested',
      loanId,
      recipient: 'lender',
      status: 'pending',
    });
  });

  it('rejects borrowing your own tool', async () => {
    const { lender, requestAs } = await scenario();
    await expect(requestAs(lender)).rejects.toThrow(/your own tool/);
  });

  it('rejects past, reversed and over-long periods', async () => {
    const { borrower, requestAs } = await scenario();
    await expect(
      requestAs(borrower, '2026-06-09', '2026-06-10'),
    ).rejects.toThrow(/past/);
    await expect(
      requestAs(borrower, '2026-06-14', '2026-06-12'),
    ).rejects.toThrow(/on or after/);
    await expect(
      requestAs(borrower, '2026-06-10', '2026-07-30'),
    ).rejects.toThrow(/at most 30 days/);
  });

  it('rejects a duplicate pending request for the same tool', async () => {
    const { borrower, requestAs } = await scenario();
    await requestAs(borrower);
    await expect(
      requestAs(borrower, '2026-06-20', '2026-06-21'),
    ).rejects.toThrow(/already have a pending/);
  });
});

describe('lender decisions', () => {
  it('approves, auto-declines overlapping requests and notifies everyone', async () => {
    const { t, lender, borrower, stranger, requestAs, outbox } =
      await scenario();
    const winner = await requestAs(borrower, '2026-06-12', '2026-06-14');
    const overlapping = await requestAs(stranger, '2026-06-14', '2026-06-15');

    await lender.as.mutation(api.loans.approve, { loanId: winner });

    const [approved, declined] = await t.run(async (ctx) => [
      await ctx.db.get('loans', winner),
      await ctx.db.get('loans', overlapping),
    ]);
    expect(approved?.status).toBe('approved');
    expect(declined).toMatchObject({
      status: 'declined',
      declineReason: 'conflict',
    });
    expect(
      (await outbox())
        .map((event) => `${event.type}->${event.recipient}`)
        .sort(),
    ).toEqual([
      'loan.approved->borrower',
      'loan.declined->borrower',
      'loan.requested->lender',
      'loan.requested->lender',
    ]);
  });

  it('rejects new requests that overlap an approved loan', async () => {
    const { lender, borrower, stranger, requestAs } = await scenario();
    const loanId = await requestAs(borrower, '2026-06-12', '2026-06-14');
    await lender.as.mutation(api.loans.approve, { loanId });
    await expect(
      requestAs(stranger, '2026-06-13', '2026-06-13'),
    ).rejects.toThrow(/already booked/);
  });

  it('only the lender can approve or decline; admins cannot decide for them', async () => {
    const { borrower, stranger, admin, requestAs } = await scenario();
    const loanId = await requestAs(borrower);

    await expect(
      borrower.as.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow(/only the owner/i);
    await expect(
      admin.as.mutation(api.loans.decline, { loanId }),
    ).rejects.toThrow(/only the owner/i);
    // A stranger can't even tell the request exists.
    await expect(
      stranger.as.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow(/not found/i);
  });

  it('enforces the state machine', async () => {
    const { lender, borrower, requestAs } = await scenario();
    const loanId = await requestAs(borrower);
    await lender.as.mutation(api.loans.decline, { loanId });
    await expect(
      lender.as.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow(/already declined/);
    await expect(
      borrower.as.mutation(api.loans.cancel, { loanId }),
    ).rejects.toThrow(/already declined/);
  });
});

describe('returns and cancellations', () => {
  async function approvedLoan() {
    const context = await scenario();
    const loanId = await context.requestAs(
      context.borrower,
      '2026-06-10',
      '2026-06-11',
    );
    await context.lender.as.mutation(api.loans.approve, { loanId });
    return { ...context, loanId };
  }

  it('the lender marks a loan returned', async () => {
    const { t, lender, loanId } = await approvedLoan();
    await lender.as.mutation(api.loans.markReturned, { loanId });
    expect((await t.run((ctx) => ctx.db.get('loans', loanId)))?.status).toBe(
      'returned',
    );
  });

  it('an admin may mark returned (dispute resolution)', async () => {
    const { admin, loanId } = await approvedLoan();
    await admin.as.mutation(api.loans.markReturned, { loanId });
  });

  it('the borrower cannot mark their own loan returned', async () => {
    const { borrower, loanId } = await approvedLoan();
    await expect(
      borrower.as.mutation(api.loans.markReturned, { loanId }),
    ).rejects.toThrow(/only the owner/i);
  });

  it('only the borrower can withdraw a pending request', async () => {
    const { lender, borrower, requestAs } = await scenario();
    const loanId: Id<'loans'> = await requestAs(borrower);
    await expect(
      lender.as.mutation(api.loans.cancel, { loanId }),
    ).rejects.toThrow(/only the borrower/i);
    await borrower.as.mutation(api.loans.cancel, { loanId });
  });
});

describe('views are scoped to the viewer', () => {
  it('shows requests to the two parties only', async () => {
    const { lender, borrower, stranger, requestAs } = await scenario();
    await requestAs(borrower);

    expect(await borrower.as.query(api.loans.listMine, {})).toHaveLength(1);
    expect(await lender.as.query(api.loans.listIncoming, {})).toHaveLength(1);
    expect(await stranger.as.query(api.loans.listMine, {})).toHaveLength(0);
    expect(await stranger.as.query(api.loans.listIncoming, {})).toHaveLength(0);
  });
});
