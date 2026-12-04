/// <reference types="vitest/importMeta" />
import rateLimiter from '@convex-dev/rate-limiter/test';
import { convexTest } from 'convex-test';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import schema from './schema';

export const modules = import.meta.glob('./**/*.*s');

export const TEST_SECRETS = {
  LENDLOOP_TO_N8N_SECRET: 'test-outbound-secret-0123456789abcdef0123',
  N8N_TO_LENDLOOP_SECRET: 'test-inbound-secret-0123456789abcdef01234',
} as const;

export function setupEnv(): void {
  process.env.APP_URL = 'http://localhost:3000';
  process.env.CONVEX_SITE_URL = 'http://convex.test';
  process.env.LENDLOOP_TIMEZONE = 'UTC';
  process.env.N8N_LOAN_EVENTS_WEBHOOK_URL =
    'http://n8n.test/webhook/lendloop/loan-events';
  process.env.LENDLOOP_TO_N8N_SECRET = TEST_SECRETS.LENDLOOP_TO_N8N_SECRET;
  process.env.N8N_TO_LENDLOOP_SECRET = TEST_SECRETS.N8N_TO_LENDLOOP_SECRET;
  delete process.env.N8N_TO_LENDLOOP_SECRET_PREVIOUS;
}

export function newTest() {
  setupEnv();
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  return t;
}

type T = ReturnType<typeof newTest>;

export type Person = {
  id: Id<'users'>;
  as: ReturnType<T['withIdentity']>;
};

/** Create a provisioned user and an authenticated client acting as them. */
export async function createPerson(
  t: T,
  name: string,
  options: { role?: 'admin' | 'user'; email?: string } = {},
): Promise<Person> {
  const tokenIdentifier = `test|${name.toLowerCase()}`;
  // Mirrors users.syncCurrent, which advances the calendar on sign-in.
  await t.mutation(internal.clock.tick, {});
  const id = await t.run((ctx) =>
    ctx.db.insert('users', {
      tokenIdentifier,
      email: options.email ?? `${name.toLowerCase()}@lendloop.test`,
      displayName: name,
      role: options.role ?? 'user',
      isTrustedLender: false,
    }),
  );
  const as = t.withIdentity({
    tokenIdentifier,
    subject: name.toLowerCase(),
    issuer: 'test',
    givenName: name,
    email: options.email ?? `${name.toLowerCase()}@lendloop.test`,
  });
  return { id, as };
}

export const sampleTool = {
  name: 'Cordless drill',
  category: 'power_tools',
  condition: 'good',
  description: 'Two batteries included.',
} as const;
