import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { SIGNATURE_HEADER, signRequest, verifyRequest } from './lib/signature';
import { MAX_ATTEMPTS } from './outbox';
import { TEST_SECRETS, createPerson, newTest, sampleTool } from './test.setup';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-10T12:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function withRequest() {
  const t = newTest();
  const lender = await createPerson(t, 'Maya');
  const borrower = await createPerson(t, 'Sam');
  const toolId = await lender.as.mutation(api.tools.create, sampleTool);
  const loanId = await borrower.as.mutation(api.loans.request, {
    toolId,
    startDate: '2026-06-12',
    endDate: '2026-06-13',
    note: 'Need it for a shelf.',
  });
  const outboxId = await t.run(async (ctx) => {
    const event = await ctx.db.query('outbox').first();
    return event!._id;
  });
  return { t, lender, borrower, toolId, loanId, outboxId };
}

function stubFetch(status: number) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(null, { status });
    }),
  );
  return calls;
}

describe('outbox delivery (Convex -> n8n)', () => {
  it('sends a signed, minimal payload', async () => {
    const { t, outboxId, loanId } = await withRequest();
    const calls = stubFetch(200);

    await t.action(internal.outbox.deliver, { outboxId });

    expect(calls).toHaveLength(1);
    const { url, init } = calls[0]!;
    const body = String(init.body);
    const payload = JSON.parse(body);
    expect(payload).toEqual({
      schemaVersion: 1,
      eventId: `evt_${outboxId}`,
      type: 'loan.requested',
      occurredAt: expect.any(String),
      loanId,
      recipient: {
        role: 'lender',
        email: 'maya@lendloop.test',
        firstName: 'Maya',
      },
      tool: { name: 'Cordless drill' },
      borrower: { firstName: 'Sam' },
      period: { start: '2026-06-12', end: '2026-06-13' },
      actionUrl: 'http://localhost:3000/incoming',
    });
    // Data minimisation: the borrower's first name only; no email, note or description.
    expect(body).not.toContain('sam@');
    expect(body).not.toContain('shelf');
    expect(body).not.toContain('batteries');

    const headers = init.headers as Record<string, string>;
    const verification = await verifyRequest({
      secrets: [TEST_SECRETS.LENDLOOP_TO_N8N_SECRET],
      header: headers[SIGNATURE_HEADER] ?? null,
      method: 'POST',
      path: new URL(url).pathname,
      body,
      nowSeconds: Math.floor(Date.now() / 1000),
    });
    expect(verification).toEqual({ ok: true });

    const event = await t.run((ctx) => ctx.db.get('outbox', outboxId));
    expect(event).toMatchObject({ status: 'delivered', attempts: 1 });
  });

  it('names the lender, not their email, to the borrower', async () => {
    const { t, lender, loanId } = await withRequest();
    await lender.as.mutation(api.loans.approve, { loanId });
    const approvedId = await t.run(async (ctx) => {
      const events = await ctx.db.query('outbox').collect();
      return events.find((event) => event.type === 'loan.approved')!._id;
    });
    const calls = stubFetch(200);

    await t.action(internal.outbox.deliver, { outboxId: approvedId });
    const body = String(calls[0]!.init.body);
    const payload = JSON.parse(body);
    expect(payload.recipient).toEqual({
      role: 'borrower',
      email: 'sam@lendloop.test',
      firstName: 'Sam',
    });
    expect(payload.lender).toEqual({ firstName: 'Maya' });
    expect(payload).not.toHaveProperty('borrower');
    expect(payload.actionUrl).toBe('http://localhost:3000/requests');
    expect(body).not.toContain('maya@');
  });
  it('schedules a retry with backoff on 5xx, then dead-letters after max attempts', async () => {
    const { t, outboxId, loanId } = await withRequest();
    stubFetch(503);

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      await t.action(internal.outbox.deliver, { outboxId });
      const event = await t.run((ctx) => ctx.db.get('outbox', outboxId));
      expect(event?.attempts).toBe(attempt);
      expect(event?.status).toBe(attempt < MAX_ATTEMPTS ? 'pending' : 'dead');
    }

    const activity = await t.run((ctx) =>
      ctx.db
        .query('activity')
        .withIndex('by_loan', (q) => q.eq('loanId', loanId))
        .collect(),
    );
    expect(activity.map((row) => row.kind)).toEqual(['notification_failed']);
  });

  it('dead-letters immediately on 401 (misconfiguration is not retryable)', async () => {
    const { t, outboxId } = await withRequest();
    stubFetch(401);
    await t.action(internal.outbox.deliver, { outboxId });
    expect(await t.run((ctx) => ctx.db.get('outbox', outboxId))).toMatchObject({
      status: 'dead',
      lastError: 'http_401',
    });
  });

  it('a delivered event is never sent twice', async () => {
    const { t, outboxId } = await withRequest();
    const calls = stubFetch(200);
    await t.action(internal.outbox.deliver, { outboxId });
    await t.action(internal.outbox.deliver, { outboxId });
    expect(calls).toHaveLength(1);
  });

  it('an admin can re-queue a dead letter', async () => {
    const { t, outboxId } = await withRequest();
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    stubFetch(401);
    await t.action(internal.outbox.deliver, { outboxId });

    await admin.as.mutation(api.admin.retryDelivery, { outboxId });
    expect(await t.run((ctx) => ctx.db.get('outbox', outboxId))).toMatchObject({
      status: 'pending',
      attempts: 0,
    });
  });
});

async function signedFetch(
  t: ReturnType<typeof newTest>,
  method: 'GET' | 'POST',
  path: string,
  payload?: unknown,
  secret: string = TEST_SECRETS.N8N_TO_LENDLOOP_SECRET,
) {
  const body = payload === undefined ? '' : JSON.stringify(payload);
  const signature = await signRequest({
    secret,
    method,
    path,
    body,
    timestamp: Math.floor(Date.now() / 1000),
  });
  return t.fetch(path, {
    method,
    headers: {
      'content-type': 'application/json',
      [SIGNATURE_HEADER]: signature,
    },
    body: method === 'GET' ? undefined : body,
  });
}

async function withOverdueLoan() {
  const context = await withRequest();
  const { t, lender, loanId } = context;
  await lender.as.mutation(api.loans.approve, { loanId });
  vi.setSystemTime(new Date('2026-06-16T08:00:00Z')); // due 06-13 -> 3 days overdue
  return { ...context, t, loanId };
}

describe('n8n -> Convex HTTP endpoints', () => {
  it('reject unsigned, wrongly signed and replayed requests', async () => {
    const { t } = await withOverdueLoan();
    expect(
      (await t.fetch('/n8n/overdue-loans', { method: 'GET' })).status,
    ).toBe(401);
    expect(
      (
        await signedFetch(
          t,
          'GET',
          '/n8n/overdue-loans',
          undefined,
          'x'.repeat(40),
        )
      ).status,
    ).toBe(401);

    const signature = await signRequest({
      secret: TEST_SECRETS.N8N_TO_LENDLOOP_SECRET,
      method: 'GET',
      path: '/n8n/overdue-loans',
      body: '',
      timestamp: Math.floor(Date.now() / 1000) - 3600,
    });
    const replay = await t.fetch('/n8n/overdue-loans', {
      method: 'GET',
      headers: { [SIGNATURE_HEADER]: signature },
    });
    expect(replay.status).toBe(401);
  });

  it('lists overdue loans with only the fields a reminder needs', async () => {
    const { t, loanId } = await withOverdueLoan();
    const response = await signedFetch(t, 'GET', '/n8n/overdue-loans');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      asOf: '2026-06-16',
      hasMore: false,
      skippedNoEmail: 0,
      loans: [
        {
          loanId,
          reminderKey: `${loanId}:2026-06-16`,
          dueDate: '2026-06-13',
          daysOverdue: 3,
          tool: { name: 'Cordless drill' },
          borrower: { email: 'sam@lendloop.test', firstName: 'Sam' },
          lender: { firstName: 'Maya' },
          actionUrl: 'http://localhost:3000/requests',
        },
      ],
    });
  });

  it('reminder write-back is idempotent and suppresses same-day re-sends', async () => {
    const { t, loanId } = await withOverdueLoan();
    const reminderKey = `${loanId}:2026-06-16`;
    const report = { reminderKey, status: 'sent', channel: 'email' };

    const first = await signedFetch(t, 'POST', '/n8n/reminders', report);
    const second = await signedFetch(t, 'POST', '/n8n/reminders', report);
    expect(await first.json()).toEqual({ result: 'created' });
    expect(await second.json()).toEqual({ result: 'duplicate' });

    // A late "failed" report for the same key must not downgrade "sent".
    await signedFetch(t, 'POST', '/n8n/reminders', {
      ...report,
      status: 'failed',
    });

    const state = await t.run(async (ctx) => ({
      reminders: await ctx.db.query('reminders').collect(),
      activity: await ctx.db
        .query('activity')
        .withIndex('by_loan', (q) => q.eq('loanId', loanId as Id<'loans'>))
        .collect(),
    }));
    expect(state.reminders).toHaveLength(1);
    expect(state.reminders[0]).toMatchObject({
      status: 'sent',
      reportCount: 3,
    });
    expect(
      state.activity.filter((row) => row.kind === 'reminder_sent'),
    ).toHaveLength(1);

    const rerun = await (
      await signedFetch(t, 'GET', '/n8n/overdue-loans')
    ).json();
    expect(rerun.loans).toEqual([]);
  });

  it('a failed reminder is retried on the next run and can be upgraded to sent', async () => {
    const { t, loanId } = await withOverdueLoan();
    const reminderKey = `${loanId}:2026-06-16`;
    await signedFetch(t, 'POST', '/n8n/reminders', {
      reminderKey,
      status: 'failed',
      channel: 'email',
    });
    expect(
      (await (await signedFetch(t, 'GET', '/n8n/overdue-loans')).json()).loans,
    ).toHaveLength(1);

    const upgraded = await signedFetch(t, 'POST', '/n8n/reminders', {
      reminderKey,
      status: 'sent',
      channel: 'email',
    });
    expect(await upgraded.json()).toEqual({ result: 'updated' });
  });

  it('records notification acknowledgements once and shows them on the loan', async () => {
    const { t, outboxId, borrower } = await withRequest();
    const ack = {
      eventId: `evt_${outboxId}`,
      status: 'sent',
      channel: 'email',
    };
    expect(
      await (await signedFetch(t, 'POST', '/n8n/notifications', ack)).json(),
    ).toEqual({ result: 'created' });
    expect(
      await (await signedFetch(t, 'POST', '/n8n/notifications', ack)).json(),
    ).toEqual({ result: 'duplicate' });

    const [mine] = await borrower.as.query(api.loans.listMine, {});
    expect(mine?.activity).toEqual([
      expect.objectContaining({
        kind: 'notification_sent',
        recipient: 'lender',
        channel: 'email',
      }),
    ]);
  });

  it('records workflow failures idempotently by execution id', async () => {
    const { t } = await withRequest();
    const failure = {
      executionId: '42',
      workflowName: 'LendLoop · Overdue reminders',
      message: 'SMTP timeout',
    };
    await signedFetch(t, 'POST', '/n8n/workflow-failures', failure);
    await signedFetch(t, 'POST', '/n8n/workflow-failures', failure);
    expect(
      await t.run((ctx) => ctx.db.query('workflowFailures').collect()),
    ).toHaveLength(1);
  });

  it('rejects malformed payloads and unknown ids without leaking details', async () => {
    const { t } = await withRequest();
    const bad = await signedFetch(t, 'POST', '/n8n/reminders', {
      reminderKey: 'x',
      status: 'maybe',
    });
    expect(bad.status).toBe(422);
    expect(await bad.json()).toEqual({ error: { code: 'invalid_payload' } });

    const unknown = await signedFetch(t, 'POST', '/n8n/reminders', {
      reminderKey: 'nope:2026-06-16',
      status: 'sent',
      channel: 'email',
    });
    expect(await unknown.json()).toEqual({ result: 'not_found' });
  });
});

describe('delivery edge cases', () => {
  it('never sends for someone without an email: dead-lettered at once, shown on the loan', async () => {
    const { t, lender, outboxId, loanId } = await withRequest();
    await t.run((ctx) =>
      ctx.db.patch('users', lender.id, { email: undefined }),
    );
    const calls = stubFetch(200);

    await t.action(internal.outbox.deliver, { outboxId });
    expect(calls).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.get('outbox', outboxId))).toMatchObject({
      status: 'dead',
      lastError: 'recipient_email_missing',
    });
    const activity = await t.run((ctx) =>
      ctx.db
        .query('activity')
        .withIndex('by_loan', (q) => q.eq('loanId', loanId))
        .collect(),
    );
    expect(activity.map((row) => row.kind)).toEqual([
      'notification_undeliverable',
    ]);
  });

  it('bad configuration is a counted retry, not a loop the sweep repeats forever', async () => {
    const { t, outboxId } = await withRequest();
    const calls = stubFetch(200);
    process.env.APP_URL = 'not a url';

    await t.action(internal.outbox.deliver, { outboxId });
    expect(calls).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.get('outbox', outboxId))).toMatchObject({
      status: 'pending',
      attempts: 1,
      lastError: 'config_invalid',
    });
  });

  it('a worker that keeps dying mid-delivery is dead-lettered at the attempt limit', async () => {
    const { t, outboxId, loanId } = await withRequest();
    const calls = stubFetch(200);
    // Claimed MAX_ATTEMPTS times, never reported back, lease long expired.
    await t.run((ctx) =>
      ctx.db.patch('outbox', outboxId, {
        status: 'delivering',
        attempts: MAX_ATTEMPTS,
        leaseExpiresAt: Date.now() - 1,
      }),
    );

    await t.action(internal.outbox.deliver, { outboxId });
    expect(calls).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.get('outbox', outboxId))).toMatchObject({
      status: 'dead',
      lastError: 'worker_lost',
    });
    const activity = await t.run((ctx) =>
      ctx.db
        .query('activity')
        .withIndex('by_loan', (q) => q.eq('loanId', loanId))
        .collect(),
    );
    expect(activity.map((row) => row.kind)).toEqual(['notification_failed']);
  });

  it('a live lease is never taken over by a second worker', async () => {
    const { t, outboxId } = await withRequest();
    const calls = stubFetch(200);
    await t.run((ctx) =>
      ctx.db.patch('outbox', outboxId, {
        status: 'delivering',
        attempts: 1,
        leaseExpiresAt: Date.now() + 30_000,
      }),
    );
    await t.action(internal.outbox.deliver, { outboxId });
    expect(calls).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.get('outbox', outboxId))).toMatchObject({
      status: 'delivering',
      attempts: 1,
    });
  });
});

describe('HTTP request tracing and limits', () => {
  it('echoes a well-formed request id and mints one otherwise', async () => {
    const { t } = await withRequest();
    const echoed = await t.fetch('/n8n/overdue-loans', {
      method: 'GET',
      headers: { 'x-request-id': 'n8n-exec-4821' },
    });
    expect(echoed.headers.get('x-request-id')).toBe('n8n-exec-4821');

    const minted = await t.fetch('/n8n/overdue-loans', {
      method: 'GET',
      headers: { 'x-request-id': 'bad id <script>' },
    });
    expect(minted.headers.get('x-request-id')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('logs every request with its outcome and duration, never the body', async () => {
    const { t, outboxId } = await withRequest();
    const lines: string[] = [];
    for (const level of ['log', 'warn', 'error'] as const) {
      vi.spyOn(console, level).mockImplementation((line: unknown) => {
        lines.push(String(line));
      });
    }
    await signedFetch(t, 'POST', '/n8n/notifications', {
      eventId: `evt_${outboxId}`,
      status: 'sent',
      channel: 'email',
    });
    await t.fetch('/n8n/notifications', { method: 'POST', body: '{}' });

    const events = lines
      .filter((line) => line.startsWith('{'))
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((entry) => String(entry.event).startsWith('http.'));
    expect(events).toEqual([
      expect.objectContaining({
        event: 'http.request',
        endpoint: 'notifications',
        status: 200,
        durationMs: expect.any(Number),
        requestId: expect.any(String),
      }),
      expect.objectContaining({
        event: 'http.request_rejected',
        level: 'warn',
        status: 401,
        code: 'invalid_signature',
      }),
    ]);
    // The payload's event id never reaches a log line.
    expect(lines.join('\n')).not.toContain('evt_');
  });

  it('rejects a body that is too large in bytes even when short in characters', async () => {
    const { t } = await withRequest();
    // 6,000 three-byte characters: 18 KB on the wire, 6,000 in .length.
    const response = await signedFetch(t, 'POST', '/n8n/workflow-failures', {
      executionId: '1',
      workflowName: 'x',
      message: '€'.repeat(6_000),
    });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: { code: 'payload_too_large' },
    });
  });

  it('answers malformed JSON with a bare code', async () => {
    const { t } = await withRequest();
    const body = '{"eventId": ';
    const signature = await signRequest({
      secret: TEST_SECRETS.N8N_TO_LENDLOOP_SECRET,
      method: 'POST',
      path: '/n8n/notifications',
      body,
      timestamp: Math.floor(Date.now() / 1000),
    });
    const response = await t.fetch('/n8n/notifications', {
      method: 'POST',
      headers: { [SIGNATURE_HEADER]: signature },
      body,
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: 'invalid_json' } });
  });
});
