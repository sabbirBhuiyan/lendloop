import { httpRouter } from 'convex/server';
import { z } from 'zod';

import { internal } from './_generated/api';
import { httpAction, type ActionCtx } from './_generated/server';
import { computeToday } from './lib/clock';
import { getConfig, inboundSecrets } from './lib/config';
import { errorFields, log, type LogFields } from './lib/log';
import { SIGNATURE_HEADER, verifyRequest } from './lib/signature';
import {
  preflight as photoPreflight,
  serve as servePhoto,
  upload as uploadPhoto,
} from './photos';

const MAX_BODY_BYTES = 16 * 1024;
export const REQUEST_ID_HEADER = 'x-request-id';
/** A caller's id is echoed only if it is short and plain; else we mint one. */
const REQUEST_ID = /^[A-Za-z0-9._:-]{8,64}$/;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  });
}

/** A refusal: the bare code goes to the caller, `fields` only to the logs. */
type Rejection = {
  status: number;
  code: string;
  level: 'warn' | 'error';
  fields?: LogFields;
};
const reject = (
  status: number,
  code: string,
  level: Rejection['level'] = 'warn',
  fields?: LogFields,
): Rejection => ({ status, code, level, fields });

/**
 * Wrap an n8n -> Convex endpoint: size limit, HMAC verification against the
 * exact raw body (+ method, path, timestamp), then schema validation.
 * Failures return a bare error code; details go to structured logs only.
 * Every request gets a request id (n8n's, or a fresh one), echoed in the
 * response and on its log line, so one execution can be traced end to end.
 */
function signedEndpoint<Schema extends z.ZodType>(
  name: string,
  schema: Schema,
  handle: (ctx: ActionCtx, input: z.infer<Schema>) => Promise<unknown>,
) {
  async function run(
    ctx: ActionCtx,
    request: Request,
  ): Promise<{ status: number; body: unknown } | Rejection> {
    const declaredLength = Number(request.headers.get('content-length') ?? 0);
    if (declaredLength > MAX_BODY_BYTES) {
      return reject(413, 'payload_too_large');
    }
    const body = await request.text();
    // Bytes, not UTF-16 units: a body of multi-byte characters can be
    // under the limit in .length and well over it on the wire.
    if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES) {
      return reject(413, 'payload_too_large');
    }

    let secrets: string[];
    try {
      secrets = inboundSecrets(getConfig());
    } catch {
      return reject(503, 'not_configured', 'error', {
        cause: 'config_invalid',
      });
    }
    if (secrets.length === 0) {
      return reject(503, 'not_configured', 'error', {
        cause: 'secret_missing',
      });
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
      return reject(401, 'invalid_signature', 'warn', {
        cause: verification.reason,
      });
    }

    let decoded: unknown = {};
    if (body.length > 0) {
      try {
        decoded = JSON.parse(body);
      } catch {
        return reject(400, 'invalid_json');
      }
    }
    const parsed = schema.safeParse(decoded);
    if (!parsed.success) {
      return reject(422, 'invalid_payload', 'warn', {
        fields: parsed.error.issues
          .map((issue) => issue.path.join('.'))
          .join(','),
      });
    }

    try {
      return { status: 200, body: await handle(ctx, parsed.data) };
    } catch (error: unknown) {
      return reject(500, 'internal_error', 'error', errorFields(error));
    }
  }

  return httpAction(async (ctx, request) => {
    const startedAt = Date.now();
    const offered = request.headers.get(REQUEST_ID_HEADER);
    const requestId =
      offered && REQUEST_ID.test(offered) ? offered : crypto.randomUUID();

    const outcome = await run(ctx, request);
    const isRejection = 'code' in outcome;
    const response = isRejection
      ? json(outcome.status, { error: { code: outcome.code } })
      : json(outcome.status, outcome.body);
    response.headers.set(REQUEST_ID_HEADER, requestId);

    const fields: LogFields = {
      endpoint: name,
      requestId,
      status: outcome.status,
      durationMs: Date.now() - startedAt,
    };
    if (isRejection) {
      log[outcome.level]('http.request_rejected', {
        ...fields,
        code: outcome.code,
        ...outcome.fields,
      });
    } else {
      log.info('http.request', fields);
    }
    return response;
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

/** Photo uploads from the signed-in app, and the photos (see photos.ts). */
http.route({ path: '/photos', method: 'POST', handler: uploadPhoto });
http.route({ path: '/photos', method: 'OPTIONS', handler: photoPreflight });
http.route({ pathPrefix: '/photos/', method: 'GET', handler: servePhoto });

export default http;
