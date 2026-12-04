import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, internal } from './_generated/api';
import { createPerson, newTest, sampleTool } from './test.setup';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-10T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

async function scenario() {
  const t = newTest();
  const lender = await createPerson(t, 'Maya');
  const borrower = await createPerson(t, 'Sam');
  const other = await createPerson(t, 'Eve');
  const admin = await createPerson(t, 'Ada', { role: 'admin' });
  const toolId = await lender.as.mutation(api.tools.create, sampleTool);
  const ladderId = await lender.as.mutation(api.tools.create, {
    ...sampleTool,
    name: 'Ladder',
    category: 'ladders',
  });
  const setDay = async (iso: string) => {
    vi.setSystemTime(new Date(`${iso}T12:00:00Z`));
    await t.mutation(internal.clock.tick, {});
  };
  return { t, lender, borrower, other, admin, toolId, ladderId, setDay };
}

describe('lender profile', () => {
  it('shows first name, totals and listings, and nothing about borrowers', async () => {
    const { lender, borrower, toolId, setDay } = await scenario();
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-10',
      endDate: '2026-06-11',
    });
    await lender.as.mutation(api.loans.approve, { loanId });
    await setDay('2026-06-11');
    await lender.as.mutation(api.loans.markReturned, { loanId });

    const profile = await borrower.as.query(api.people.lenderProfile, {
      toolId,
    });
    expect(profile).toMatchObject({
      displayName: 'Maya',
      isTrustedLender: false,
      isYou: false,
      lent: 1,
      answers: null, // one answer is not a habit
    });
    expect(profile?.listings.map((tool) => tool.name).sort()).toEqual([
      'Cordless drill',
      'Ladder',
    ]);
    // The return validator is the guard; check the shape too.
    expect(Object.keys(profile ?? {}).sort()).toEqual([
      'answers',
      'displayName',
      'isTrustedLender',
      'isYou',
      'lent',
      'listings',
      'memberSince',
    ]);
    expect(JSON.stringify(profile)).not.toMatch(/Sam|@|sam/);
  });

  it('needs a signed-in neighbour, and is gone with the listing', async () => {
    const { t, lender, other, toolId } = await scenario();
    await expect(
      t.query(api.people.lenderProfile, { toolId }),
    ).rejects.toThrow();
    await lender.as.mutation(api.tools.remove, { toolId });
    expect(
      await other.as.query(api.people.lenderProfile, { toolId }),
    ).toBeNull();
  });

  it('tells you when it is your own profile', async () => {
    const { lender, toolId } = await scenario();
    const profile = await lender.as.query(api.people.lenderProfile, { toolId });
    expect(profile?.isYou).toBe(true);
  });
});

describe('borrower record on incoming requests', () => {
  it('shows the lender totals for a pending request, late returns included', async () => {
    const { lender, borrower, other, toolId, ladderId, setDay } =
      await scenario();
    // Sam borrowed from Eve once and brought it back two days late.
    const evesToolId = await other.as.mutation(api.tools.create, {
      ...sampleTool,
      name: 'Tent',
      category: 'camping',
    });
    const late = await borrower.as.mutation(api.loans.request, {
      toolId: evesToolId,
      startDate: '2026-06-10',
      endDate: '2026-06-11',
    });
    await other.as.mutation(api.loans.approve, { loanId: late });
    await setDay('2026-06-13');
    await other.as.mutation(api.loans.markReturned, { loanId: late });

    // Then Sam asks Maya.
    await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-14',
      endDate: '2026-06-15',
    });
    const [request] = await lender.as.query(api.loans.listIncoming, {});
    expect(request.borrowerRecord).toEqual({ borrowed: 1, late: 1 });

    // A first-timer has an empty record, not a missing one.
    const first = await other.as.mutation(api.loans.request, {
      toolId: ladderId,
      startDate: '2026-06-14',
      endDate: '2026-06-15',
    });
    const incoming = await lender.as.query(api.loans.listIncoming, {});
    expect(incoming.find((loan) => loan._id === first)?.borrowerRecord).toEqual(
      { borrowed: 0, late: 0 },
    );
  });

  it('is only on pending requests, and never shown to the borrower or admins', async () => {
    const { lender, borrower, admin, toolId } = await scenario();
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-12',
      endDate: '2026-06-13',
    });
    await lender.as.mutation(api.loans.approve, { loanId });

    const [decided] = await lender.as.query(api.loans.listIncoming, {});
    expect(decided.borrowerRecord).toBeUndefined();
    const [mine] = await borrower.as.query(api.loans.listMine, {});
    expect(mine).not.toHaveProperty('borrowerRecord');
    const [adminView] = await admin.as.query(api.admin.listLoans, {});
    expect(adminView).not.toHaveProperty('borrowerRecord');
  });
});
