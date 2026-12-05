import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, internal } from './_generated/api';
import { createPerson, newTest, sampleTool } from './test.setup';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-10T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('public listing (anonymous)', () => {
  it('returns only name and category, never owner details', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    await owner.as.mutation(api.tools.create, sampleTool);

    const list = await t.query(api.tools.listPublic, {});
    expect(list).toEqual([{ name: 'Cordless drill', category: 'power_tools' }]);
    expect(Object.keys(list[0]!).sort()).toEqual(['category', 'name']);
  });

  it('hides tools that are currently on loan', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-10',
      endDate: '2026-06-11',
    });
    await owner.as.mutation(api.loans.approve, { loanId });

    expect(await t.query(api.tools.listPublic, {})).toEqual([]);
  });

  it('rejects anonymous calls to signed-in functions', async () => {
    const t = newTest();
    await expect(t.query(api.tools.listBoard, {})).rejects.toThrow(/sign in/i);
    await expect(t.mutation(api.tools.create, sampleTool)).rejects.toThrow(
      /sign in/i,
    );
  });
});

describe('listing ownership', () => {
  it('lets the owner edit and delete their listing', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);

    await owner.as.mutation(api.tools.update, {
      toolId,
      ...sampleTool,
      name: 'Impact drill',
    });
    expect((await owner.as.query(api.tools.listMine, {}))[0]?.name).toBe(
      'Impact drill',
    );

    await owner.as.mutation(api.tools.remove, { toolId });
    expect(await owner.as.query(api.tools.listMine, {})).toEqual([]);
  });

  it('forbids editing or deleting someone else’s listing, even for admins', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const stranger = await createPerson(t, 'Sam');
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);

    for (const actor of [stranger, admin]) {
      await expect(
        actor.as.mutation(api.tools.update, {
          toolId,
          ...sampleTool,
          name: 'Mine now',
        }),
      ).rejects.toThrow(/only edit your own/i);
      await expect(
        actor.as.mutation(api.tools.remove, { toolId }),
      ).rejects.toThrow(/only delete your own/i);
    }
  });

  it('validates and normalises input server-side', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    await expect(
      owner.as.mutation(api.tools.create, { ...sampleTool, name: ' x ' }),
    ).rejects.toThrow(/at least 2/);
    await expect(
      owner.as.mutation(api.tools.create, {
        ...sampleTool,
        description: 'a'.repeat(501),
      }),
    ).rejects.toThrow(/at most 500/);

    await owner.as.mutation(api.tools.create, {
      ...sampleTool,
      name: '  Big   ladder ',
    });
    expect((await owner.as.query(api.tools.listMine, {}))[0]?.name).toBe(
      'Big ladder',
    );
  });

  it('blocks deleting a listing with an outstanding loan', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-12',
      endDate: '2026-06-13',
    });
    await owner.as.mutation(api.loans.approve, { loanId });

    await expect(
      owner.as.mutation(api.tools.remove, { toolId }),
    ).rejects.toThrow(/active or upcoming loan/);
  });
});

describe('board', () => {
  it('counts listed tools per category for the filter badges', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const viewer = await createPerson(t, 'Sam');
    await owner.as.mutation(api.tools.create, sampleTool);
    const rakeId = await owner.as.mutation(api.tools.create, {
      ...sampleTool,
      name: 'Rake',
      category: 'garden',
    });
    await owner.as.mutation(api.tools.create, {
      ...sampleTool,
      name: 'Shears',
      category: 'garden',
    });
    await owner.as.mutation(api.tools.remove, { toolId: rakeId });

    const { counts, cap } = await viewer.as.query(api.tools.categoryCounts, {});
    const countOf = (category: string) =>
      counts.find((entry) => entry.category === category)?.count;
    expect(countOf('power_tools')).toBe(1);
    expect(countOf('garden')).toBe(1);
    expect(countOf('kitchen')).toBe(0);
    expect(cap).toBe(99);
  });

  it('filters by category and exposes first names only', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const viewer = await createPerson(t, 'Sam');
    await owner.as.mutation(api.tools.create, sampleTool);
    await owner.as.mutation(api.tools.create, {
      ...sampleTool,
      name: 'Rake',
      category: 'garden',
    });

    const garden = await viewer.as.query(api.tools.listBoard, {
      category: 'garden',
    });
    expect(garden.map((tool) => tool.name)).toEqual(['Rake']);
    expect(garden[0]?.owner).toEqual({
      displayName: 'Maya',
      isTrustedLender: false,
    });
    expect(JSON.stringify(garden)).not.toContain('@');
  });

  it('searches names and descriptions, name matches first', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const viewer = await createPerson(t, 'Sam');
    await owner.as.mutation(api.tools.create, {
      ...sampleTool,
      name: 'Stand mixer',
      category: 'kitchen',
      description: 'Dough hook and whisk included.',
    });
    await owner.as.mutation(api.tools.create, {
      ...sampleTool,
      name: 'Pruning hook',
      category: 'garden',
      description: 'Long handle.',
    });
    const removed = await owner.as.mutation(api.tools.create, {
      ...sampleTool,
      name: 'Hook ladder',
    });
    await owner.as.mutation(api.tools.remove, { toolId: removed });

    const names = async (args: { search: string; category?: 'garden' }) =>
      (await viewer.as.query(api.tools.listBoard, args)).map((t) => t.name);
    expect(await names({ search: 'hook' })).toEqual([
      'Pruning hook',
      'Stand mixer',
    ]);
    expect(await names({ search: 'whisk' })).toEqual(['Stand mixer']);
    expect(await names({ search: 'hook', category: 'garden' })).toEqual([
      'Pruning hook',
    ]);
    expect(await names({ search: '   ' })).toHaveLength(2);
  });

  it('opens a shared link to one tool, signed in only', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const viewer = await createPerson(t, 'Sam');
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);

    const row = await viewer.as.query(api.tools.getBoardTool, { toolId });
    expect(row?.name).toBe('Cordless drill');
    expect(row?.isMine).toBe(false);
    expect(JSON.stringify(row)).not.toContain('@');
    await expect(t.query(api.tools.getBoardTool, { toolId })).rejects.toThrow(
      /sign in/i,
    );
    // A mangled link and a deleted listing both come back empty.
    expect(
      await viewer.as.query(api.tools.getBoardTool, { toolId: 'not-an-id' }),
    ).toBeNull();
    await owner.as.mutation(api.tools.remove, { toolId });
    expect(
      await viewer.as.query(api.tools.getBoardTool, { toolId }),
    ).toBeNull();
  });
});

describe('listing edge cases', () => {
  it('deleting a listing declines its waiting requests and tells the borrowers', async () => {
    const t = newTest();
    const lender = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await lender.as.mutation(api.tools.create, sampleTool);
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-12',
      endDate: '2026-06-13',
    });
    await lender.as.mutation(api.tools.remove, { toolId });

    const loan = await t.run((ctx) => ctx.db.get('loans', loanId));
    expect(loan).toMatchObject({
      status: 'declined',
      declineReason: 'listing_removed',
    });
    const events = await t.run((ctx) => ctx.db.query('outbox').collect());
    expect(
      events.filter((event) => event.type === 'loan.declined'),
    ).toMatchObject([{ loanId, recipient: 'borrower' }]);
  });

  it('the board shows a late loan holding the tool through today', async () => {
    const t = newTest();
    const lender = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await lender.as.mutation(api.tools.create, sampleTool);
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-10',
      endDate: '2026-06-11',
    });
    await lender.as.mutation(api.loans.approve, { loanId });

    vi.setSystemTime(new Date('2026-06-14T12:00:00Z'));
    await t.mutation(internal.clock.tick, {});
    const [tool] = await borrower.as.query(api.tools.listBoard, {});
    expect(tool.availability).toEqual({
      state: 'on_loan',
      until: '2026-06-11',
      isOverdue: true,
    });
    expect(tool.bookedPeriods).toEqual([
      { start: '2026-06-10', end: '2026-06-14', isLate: true },
    ]);
  });
});
