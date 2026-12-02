import { httpRouter } from 'convex/server';
import { z } from 'zod';

import { internal } from './_generated/api';
import { httpAction, type ActionCtx } from './_generated/server';
import { computeToday } from './lib/clock';
import { getConfig, inboundSecrets } from './lib/config';
import { log } from './lib/log';
import { SIGNATURE_HEADER, verifyRequest } from './lib/signature';

const MAX_BODY_BYTES = 16 * 1024;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  });
}

const errorResponse = (status: number, code: string) =>
  json(status, { error: { code } });

/**
 * Wrap an n8n -> Convex endpoint: size limit, HMAC verification against the
 * exact raw body (+ method, path, timestamp), then schema validation.
 * Failures return a bare error code; details go to structured logs only.
 */
function signedEndpoint<Schema extends z.ZodType>(
  name: string,
  schema: Schema,
  handle: (ctx: ActionCtx, input: z.infer<Schema>) => Promise<unknown>,
) {
  return httpAction(async (ctx, request) => {
    const declaredLength = Number(request.headers.get('content-length') ?? 0);
    if (declaredLength > MAX_BODY_BYTES) {
      return errorResponse(413, 'payload_too_large');
    }
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES) {
      return errorResponse(413, 'payload_too_large');
    }

    let secrets: string[];
    try {
      secrets = inboundSecrets(getConfig());
    } catch {
      log.error('http.config_invalid', { endpoint: name });
      return errorResponse(503, 'not_configured');
    }
    if (secrets.length === 0) {
      log.error('http.secret_missing', { endpoint: name });
      return errorResponse(503, 'not_configured');
    }

    const verification = await verifyRequest({
      secrets,
      header: request.headers.get(SIGNATURE_HEADER),
      method: request.method,
      path: new URL(request.url).pathname,
      body,
      nowSeconds: Math.floor(Date.now() / 1000),
    });
    if (!verification.ok) {
      log.warn('http.signature_rejected', {
        endpoint: name,
        reason: verification.reason,
      });
      return errorResponse(401, 'invalid_signature');
    }

    let decoded: unknown = {};
    if (body.length > 0) {
      try {
        decoded = JSON.parse(body);
      } catch {
        return errorResponse(400, 'invalid_json');
      }
    }
    const parsed = schema.safeParse(decoded);
    if (!parsed.success) {
      log.warn('http.validation_failed', {
        endpoint: name,
        fields: parsed.error.issues
          .map((issue) => issue.path.join('.'))
          .join(','),
      });
      return errorResponse(422, 'invalid_payload');
    }

    try {
      return json(200, await handle(ctx, parsed.data));
    } catch (error: unknown) {
      log.error('http.handler_failed', {
        endpoint: name,
        error: error instanceof Error ? error.name : 'unknown',
      });
      return errorResponse(500, 'internal_error');
    }
  });
}

const http = httpRouter();

http.route({
  path: '/health',
  method: 'GET',
  handler: httpAction(async () => json(200, { ok: true })),
});

/** Daily reminder workflow: which borrowers need a nudge today? */
http.route({
  path: '/n8n/overdue-loans',
  method: 'GET',
  handler: signedEndpoint('overdue_loans', z.object({}), async (ctx) => {
    const asOf = computeToday();
    const result = await ctx.runQuery(internal.automation.overdueLoans, {
      date: asOf,
    });
    log.info('automation.overdue_fetched', {
      count: result.loans.length,
      skippedNoEmail: result.skippedNoEmail,
    });
    return { asOf, ...result };
  }),
});

const reportStatus = z.enum(['sent', 'failed']);
const channel = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[a-z_]+$/);

/** Reminder write-back. Idempotent on `reminderKey` (loan + calendar day). */
http.route({
  path: '/n8n/reminders',
  method: 'POST',
  handler: signedEndpoint(
    'reminders',
    z.object({
      reminderKey: z.string().min(3).max(80),
      status: reportStatus,
      channel,
    }),
    async (ctx, input) => ({
      result: await ctx.runMutation(internal.automation.recordReminder, input),
    }),
  ),
});

/** Request-notification write-back. Idempotent on `eventId` + status. */
http.route({
  path: '/n8n/notifications',
  method: 'POST',
  handler: signedEndpoint(
    'notifications',
    z.object({
      eventId: z.string().min(5).max(80),
      status: reportStatus,
      channel,
    }),
    async (ctx, input) => ({
      result: await ctx.runMutation(
        internal.automation.recordNotification,
        input,
      ),
    }),
  ),
});

/** n8n error workflow: surface failed executions in the admin console. */
http.route({
  path: '/n8n/workflow-failures',
  method: 'POST',
  handler: signedEndpoint(
    'workflow_failures',
    z.object({
      executionId: z.string().min(1).max(64),
      workflowName: z.string().min(1).max(128),
      failedNode: z.string().max(128).optional(),
      message: z.string().max(2000),
    }),
    async (ctx, input) => ({
      result: await ctx.runMutation(
        internal.automation.recordWorkflowFailure,
        input,
      ),
    }),
  ),
});

export default http;
