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

  it('both sides see when it was asked for, answered and returned', async () => {
    const { lender, borrower, loanId } = await approvedLoan();
    vi.setSystemTime(new Date('2026-06-11T09:00:00Z'));
    await lender.as.mutation(api.loans.markReturned, { loanId });

    const [mine] = await borrower.as.query(api.loans.listMine, {});
    const [theirs] = await lender.as.query(api.loans.listIncoming, {});
    for (const loan of [mine, theirs]) {
      // The test clock ticks a millisecond or so per call.
      expect(loan?.requestedAt).toBeCloseTo(
        Date.parse('2026-06-10T12:00:00Z'),
        -1,
      );
      expect(loan?.decidedAt).toBeCloseTo(
        Date.parse('2026-06-10T12:00:00Z'),
        -1,
      );
      expect(loan?.returnedAt).toBeCloseTo(
        Date.parse('2026-06-11T09:00:00Z'),
        -1,
      );
    }
  });

  it('a tool that has not come back cannot be lent again until returned', async () => {
    const { t, lender, stranger, loanId, toolId } = await approvedLoan();
    vi.setSystemTime(new Date('2026-06-14T12:00:00Z')); // due 11 Jun, still out

    // Today is taken by the late loan; tomorrow can be asked for.
    await expect(
      stranger.as.mutation(api.loans.request, {
        toolId,
        startDate: '2026-06-14',
        endDate: '2026-06-15',
      }),
    ).rejects.toThrow(/hasn’t come back/);
    const laterId = await stranger.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-15',
      endDate: '2026-06-16',
    });

    // Tomorrow comes, still not back: the lender can't approve yet.
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
    await expect(
      lender.as.mutation(api.loans.approve, { loanId: laterId }),
    ).rejects.toThrow(/Mark that loan returned first/);

    await lender.as.mutation(api.loans.markReturned, { loanId });
    await lender.as.mutation(api.loans.approve, { loanId: laterId });
    expect((await t.run((ctx) => ctx.db.get('loans', laterId)))?.status).toBe(
      'approved',
    );
  });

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

  it('gives live notices only status, tool and the other first name', async () => {
    const { lender, borrower, stranger, requestAs } = await scenario();
    const loanId = await requestAs(borrower);

    const forLender = await lender.as.query(api.loans.notices, {});
    expect(forLender).toEqual({
      mine: [],
      incoming: [
        {
          _id: loanId,
          status: 'requested',
          toolName: 'Cordless drill',
          otherName: 'Sam',
        },
      ],
    });
    await lender.as.mutation(api.loans.approve, { loanId });
    const forBorrower = await borrower.as.query(api.loans.notices, {});
    expect(forBorrower.mine).toEqual([
      {
        _id: loanId,
        status: 'approved',
        toolName: 'Cordless drill',
        otherName: 'Maya',
      },
    ]);
    expect(await stranger.as.query(api.loans.notices, {})).toEqual({
      mine: [],
      incoming: [],
    });
  });
});

describe('edge cases', () => {
  it('a listing that was deleted can no longer be requested', async () => {
    const { lender, borrower, toolId, requestAs } = await scenario();
    await lender.as.mutation(api.tools.remove, { toolId });
    await expect(requestAs(borrower)).rejects.toThrow(/no longer available/);
  });

  it('refuses a start more than 90 days ahead', async () => {
    const { borrower, requestAs } = await scenario();
    await expect(
      requestAs(borrower, '2026-09-09', '2026-09-10'),
    ).rejects.toThrow(/at most 90 days ahead/);
    await requestAs(borrower, '2026-09-08', '2026-09-10'); // day 90 is fine
  });

  it('a request whose dates have passed cannot be approved, only declined', async () => {
    const { lender, borrower, requestAs } = await scenario();
    const loanId = await requestAs(borrower, '2026-06-12', '2026-06-14');
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
    await expect(
      lender.as.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow(/already passed/);
    await lender.as.mutation(api.loans.decline, { loanId });
  });

  it('returning a tool early frees the rest of its dates', async () => {
    const { lender, borrower, stranger, requestAs } = await scenario();
    const loanId = await requestAs(borrower, '2026-06-10', '2026-06-20');
    await lender.as.mutation(api.loans.approve, { loanId });
    await expect(
      requestAs(stranger, '2026-06-13', '2026-06-15'),
    ).rejects.toThrow(/already booked/);

    vi.setSystemTime(new Date('2026-06-12T12:00:00Z'));
    await lender.as.mutation(api.loans.markReturned, { loanId });
    await requestAs(stranger, '2026-06-13', '2026-06-15');
  });

  it('an approved loan cannot be withdrawn or declined, only returned', async () => {
    const { lender, borrower, requestAs } = await scenario();
    const loanId = await requestAs(borrower);
    await lender.as.mutation(api.loans.approve, { loanId });
    await expect(
      borrower.as.mutation(api.loans.cancel, { loanId }),
    ).rejects.toThrow(/already approved/);
    await expect(
      lender.as.mutation(api.loans.decline, { loanId }),
    ).rejects.toThrow(/already approved/);
  });

  it('tidies a note and refuses one that is too long', async () => {
    const { t, borrower, toolId } = await scenario();
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-12',
      endDate: '2026-06-14',
      note: '  For the shed.\n\n\n\nBack by six.  ',
    });
    const loan = await t.run((ctx) => ctx.db.get('loans', loanId));
    expect(loan?.note).toBe('For the shed.\n\nBack by six.');

    await borrower.as.mutation(api.loans.cancel, { loanId });
    await expect(
      borrower.as.mutation(api.loans.request, {
        toolId,
        startDate: '2026-06-12',
        endDate: '2026-06-14',
        note: 'x'.repeat(281),
      }),
    ).rejects.toThrow(/at most 280 characters/);
  });

  it('caps how many requests one person can have waiting', async () => {
    const { t, lender, borrower, requestAs } = await scenario();
    // Ten requests already waiting, on ten other tools.
    await t.run(async (ctx) => {
      for (let index = 0; index < 10; index++) {
        const toolId = await ctx.db.insert('tools', {
          ...sampleTool,
          ownerId: lender.id,
          status: 'active',
          updatedAt: Date.now(),
        });
        await ctx.db.insert('loans', {
          toolId,
          ownerId: lender.id,
          borrowerId: borrower.id,
          startDate: '2026-06-12',
          endDate: '2026-06-13',
          status: 'requested',
          updatedAt: Date.now(),
        });
      }
    });
    await expect(requestAs(borrower)).rejects.toThrow(
      /at most 10 pending requests/,
    );
  });
});
