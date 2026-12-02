import { z } from 'zod';

import { env } from '../_generated/server';
import { isValidTimeZone } from './dates';

/**
 * Semantic validation on top of the typed `env` declared in
 * convex/convex.config.ts. `env` guarantees presence and type at deploy
 * time; this adds format checks (URL, secret length, time zone). Errors name
 * the variable, never its value.
 */
const secret = z.string().min(32, 'must be at least 32 characters');

const configSchema = z.object({
  APP_URL: z.url().default('http://localhost:3000'),
  LENDLOOP_TIMEZONE: z
    .string()
    .default('UTC')
    .refine(isValidTimeZone, 'must be an IANA time zone'),
  N8N_LOAN_EVENTS_WEBHOOK_URL: z.url().optional(),
  LENDLOOP_TO_N8N_SECRET: secret.optional(),
  N8N_TO_LENDLOOP_SECRET: secret.optional(),
  N8N_TO_LENDLOOP_SECRET_PREVIOUS: secret.optional(),
});

export type AppConfig = z.infer<typeof configSchema>;

export function getConfig(): AppConfig {
  const parsed = configSchema.safeParse({
    APP_URL: env.APP_URL,
    LENDLOOP_TIMEZONE: env.LENDLOOP_TIMEZONE,
    N8N_LOAN_EVENTS_WEBHOOK_URL: env.N8N_LOAN_EVENTS_WEBHOOK_URL,
    LENDLOOP_TO_N8N_SECRET: env.LENDLOOP_TO_N8N_SECRET,
    N8N_TO_LENDLOOP_SECRET: env.N8N_TO_LENDLOOP_SECRET,
    N8N_TO_LENDLOOP_SECRET_PREVIOUS: env.N8N_TO_LENDLOOP_SECRET_PREVIOUS,
  });
  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid Convex environment configuration: ${fields}`);
  }
  return parsed.data;
}

export function inboundSecrets(config: AppConfig): string[] {
  return [
    config.N8N_TO_LENDLOOP_SECRET,
    config.N8N_TO_LENDLOOP_SECRET_PREVIOUS,
  ].filter((value): value is string => typeof value === 'string');
}
