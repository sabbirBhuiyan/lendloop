import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, internal } from './_generated/api';
import { createPerson, newTest, sampleTool } from './test.setup';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-10T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('admin-only functions', () => {
  it('reject regular users (vertical privilege escalation)', async () => {
    const t = newTest();
    const user = await createPerson(t, 'Sam');
    const other = await createPerson(t, 'Maya');
    const toolId = await other.as.mutation(api.tools.create, sampleTool);

    await expect(user.as.query(api.admin.listLoans, {})).rejects.toThrow(
      /administrator/,
    );
    await expect(user.as.query(api.admin.listUsers, {})).rejects.toThrow(
      /administrator/,
    );
    await expect(
      user.as.mutation(api.admin.setTrustedLender, {
        userId: user.id,
        isTrusted: true,
      }),
    ).rejects.toThrow(/administrator/);
    await expect(
      user.as.mutation(api.admin.removeTool, {
        toolId,
        reason: 'spam listing',
      }),
    ).rejects.toThrow(/administrator/);
  });

  it('a revoked admin loses access on the very next call', async () => {
    const t = newTest();
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    await admin.as.query(api.admin.listLoans, {});
    await t.mutation(internal.users.setRole, {
      email: 'ada@lendloop.test',
      role: 'user',
    });
    await expect(admin.as.query(api.admin.listLoans, {})).rejects.toThrow(
      /administrator/,
    );
  });

  it('users cannot grant themselves privileges via profile sync', async () => {
    const t = newTest();
    const user = await createPerson(t, 'Sam');
    await user.as.mutation(api.users.syncCurrent, {});
    expect(await user.as.query(api.users.me, {})).toMatchObject({
      role: 'user',
      isTrustedLender: false,
    });
  });
});

describe('moderation', () => {
  it('removes any listing with an audited reason and declines pending requests', async () => {
    const t = newTest();
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const owner = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-12',
      endDate: '2026-06-13',
    });

    await expect(
      admin.as.mutation(api.admin.removeTool, { toolId, reason: 'no' }),
    ).rejects.toThrow(/at least 5/);
    await admin.as.mutation(api.admin.removeTool, {
      toolId,
      reason: 'Prohibited item',
    });

    const state = await t.run(async (ctx) => ({
      tool: await ctx.db.get('tools', toolId),
      loan: await ctx.db.get('loans', loanId),
      audit: await ctx.db.query('auditLog').collect(),
    }));
    expect(state.tool?.status).toBe('removed');
    expect(state.loan).toMatchObject({
      status: 'declined',
      declineReason: 'listing_removed',
    });
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tool.removed_by_admin',
        actorId: admin.id,
        reason: 'Prohibited item',
      }),
    ]);
  });

  it('marks a Trusted Lender, visible on the board', async () => {
    const t = newTest();
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const owner = await createPerson(t, 'Maya');
    await owner.as.mutation(api.tools.create, sampleTool);

    await admin.as.mutation(api.admin.setTrustedLender, {
      userId: owner.id,
      isTrusted: true,
    });
    const board = await admin.as.query(api.tools.listBoard, {});
    expect(board[0]?.owner.isTrustedLender).toBe(true);
  });

  it('audits why a Trusted Lender badge was given or taken, when told', async () => {
    const t = newTest();
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const maya = await createPerson(t, 'Maya');
    const sam = await createPerson(t, 'Sam');

    await expect(
      admin.as.mutation(api.admin.setTrustedLender, {
        userId: maya.id,
        isTrusted: true,
        reason: 'x'.repeat(201),
      }),
    ).rejects.toThrow(/at most 200/);
    await admin.as.mutation(api.admin.setTrustedLender, {
      userId: maya.id,
      isTrusted: true,
      reason: '  Lent   reliably since spring ',
    });
    await admin.as.mutation(api.admin.setTrustedLender, {
      userId: maya.id,
      isTrusted: false,
    });
    // A reason of only spaces is no reason.
    await admin.as.mutation(api.admin.setTrustedLender, {
      userId: sam.id,
      isTrusted: true,
      reason: '   ',
    });

    const audit = await t.run((ctx) =>
      ctx.db.query('auditLog').order('asc').collect(),
    );
    expect(audit.map(({ action, reason }) => ({ action, reason }))).toEqual([
      {
        action: 'user.trusted_lender_granted',
        reason: 'Lent reliably since spring',
      },
      { action: 'user.trusted_lender_revoked', reason: undefined },
      { action: 'user.trusted_lender_granted', reason: undefined },
    ]);
    // The admin view shows it.
    const entries = await admin.as.query(api.admin.auditLog, {});
    expect(entries.map((entry) => entry.reason)).toEqual([
      null,
      null,
      'Lent reliably since spring',
    ]);
  });

  it('views all loans', async () => {
    const t = newTest();
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const owner = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);
    await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-12',
      endDate: '2026-06-13',
    });
    const loans = await admin.as.query(api.admin.listLoans, {});
    expect(loans).toHaveLength(1);
    expect(loans[0]).toMatchObject({
      toolName: 'Cordless drill',
      phase: 'pending',
    });
  });
});

describe('moderation edge cases', () => {
  it('removing a listing keeps a loan already under way; the lender can still close it', async () => {
    const t = newTest();
    const lender = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const toolId = await lender.as.mutation(api.tools.create, sampleTool);
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-10',
      endDate: '2026-06-12',
    });
    await lender.as.mutation(api.loans.approve, { loanId });

    await admin.as.mutation(api.admin.removeTool, {
      toolId,
      reason: 'Unsafe: frayed cable',
    });
    expect(await borrower.as.query(api.tools.listBoard, {})).toEqual([]);
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);
    await lender.as.mutation(api.loans.markReturned, { loanId });
  });

  it('a removal needs a real reason', async () => {
    const t = newTest();
    const lender = await createPerson(t, 'Maya');
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const toolId = await lender.as.mutation(api.tools.create, sampleTool);
    await expect(
      admin.as.mutation(api.admin.removeTool, { toolId, reason: '  no ' }),
    ).rejects.toThrow(/at least 5/);
  });
});

describe('needs attention', () => {
  it('counts what an admin should look at, and only admins see it', async () => {
    const t = newTest();
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const lender = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await lender.as.mutation(api.tools.create, sampleTool);
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-12',
      endDate: '2026-06-13',
    });
    await lender.as.mutation(api.loans.approve, { loanId });

    const calm = await admin.as.query(api.admin.attention, {});
    expect(calm).toMatchObject({
      failedDeliveries: 0,
      recentFailedRuns: 0,
      overdueLoans: 0,
    });

    vi.setSystemTime(new Date('2026-06-16T08:00:00Z'));
    await t.mutation(internal.clock.tick, {});
    await t.run(async (ctx) => {
      await ctx.db.insert('outbox', {
        type: 'loan.approved',
        loanId,
        recipient: 'borrower',
        status: 'dead',
        attempts: 5,
        nextAttemptAt: Date.now(),
      });
      const day = 86_400_000;
      for (const [executionId, ago] of [
        ['recent', day],
        ['old', 30 * day],
      ] as const) {
        await ctx.db.insert('workflowFailures', {
          executionId,
          workflowName: 'Loan event notification',
          message: 'SMTP down',
          occurredAt: Date.now() - ago,
        });
      }
    });

    expect(await admin.as.query(api.admin.attention, {})).toMatchObject({
      failedDeliveries: 1,
      recentFailedRuns: 1,
      overdueLoans: 1,
    });
    await expect(borrower.as.query(api.admin.attention, {})).rejects.toThrow(
      /administrator/,
    );
  });
});
