import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { createPerson, newTest, sampleTool } from './test.setup';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-10T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('calendar clock (no Date.now() in queries)', () => {
  it('queries see a new day only when the clock advances, then update reactively', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);
    const loanId = await borrower.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-11',
      endDate: '2026-06-11',
    });
    await owner.as.mutation(api.loans.approve, { loanId });

    const availability = async () =>
      (await borrower.as.query(api.tools.listBoard, {}))[0]?.availability;
    expect(await availability()).toEqual({
      state: 'available',
      nextBookedFrom: '2026-06-11',
    });

    vi.setSystemTime(new Date('2026-06-11T09:00:00Z'));
    // Same stored date until the cron ticks: results are cache-stable.
    expect((await availability())?.state).toBe('available');

    await t.mutation(internal.clock.tick, {});
    expect(await availability()).toEqual({
      state: 'on_loan',
      until: '2026-06-11',
      isOverdue: false,
    });

    vi.setSystemTime(new Date('2026-06-12T09:00:00Z'));
    await t.mutation(internal.clock.tick, {});
    expect(await availability()).toEqual({
      state: 'on_loan',
      until: '2026-06-11',
      isOverdue: true,
    });
  });

  it('respects the configured community time zone', async () => {
    const t = newTest();
    process.env.LENDLOOP_TIMEZONE = 'Asia/Dhaka'; // UTC+6
    vi.setSystemTime(new Date('2026-06-10T20:00:00Z'));
    await t.mutation(internal.clock.tick, {});
    const stored = await t.run((ctx) => ctx.db.query('clock').first());
    expect(stored?.date).toBe('2026-06-11');
  });
});

describe('rate limiting (anti email-bombing)', () => {
  it('caps bursts of borrow requests per user, with a friendly message', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolIds: Id<'tools'>[] = [];
    for (let index = 0; index < 6; index++) {
      toolIds.push(
        await owner.as.mutation(api.tools.create, {
          ...sampleTool,
          name: `Tool ${index}`,
        }),
      );
    }
    const request = (toolId: (typeof toolIds)[number]) =>
      borrower.as.mutation(api.loans.request, {
        toolId,
        startDate: '2026-06-12',
        endDate: '2026-06-12',
      });

    for (const toolId of toolIds.slice(0, 5)) await request(toolId);
    await expect(request(toolIds[5]!)).rejects.toThrow(/too often/);

    // Tokens refill over time.
    vi.advanceTimersByTime(60 * 60 * 1000);
    await expect(request(toolIds[5]!)).resolves.toBeDefined();
  });

  it('does not spend a token on a request that fails validation', async () => {
    const t = newTest();
    const owner = await createPerson(t, 'Maya');
    const borrower = await createPerson(t, 'Sam');
    const toolId = await owner.as.mutation(api.tools.create, sampleTool);
    for (let attempt = 0; attempt < 8; attempt++) {
      await expect(
        borrower.as.mutation(api.loans.request, {
          toolId,
          startDate: '2026-06-01',
          endDate: '2026-06-02',
        }),
      ).rejects.toThrow(/past/);
    }
    await expect(
      borrower.as.mutation(api.loans.request, {
        toolId,
        startDate: '2026-06-12',
        endDate: '2026-06-12',
      }),
    ).resolves.toBeDefined();
  });
});

describe('community date for the calendar', () => {
  it('serves the server’s today, not the browser’s', async () => {
    const t = newTest();
    await createPerson(t, 'Maya'); // ticks the clock
    expect(await t.query(api.clock.today, {})).toBe('2026-06-10');
    vi.setSystemTime(new Date('2026-06-11T00:30:00Z'));
    await t.mutation(internal.clock.tick, {});
    expect(await t.query(api.clock.today, {})).toBe('2026-06-11');
  });
});
