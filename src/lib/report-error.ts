import { isAppErrorData, type AppErrorData } from '@convex/lib/errors';
import { ConvexError } from 'convex/values';

/**
 * An app error is an expected outcome: a rule said no ("those dates are
 * taken") and carries a stable code and a message written for the user.
 * Anything else is unexpected and worth reporting.
 */
export function appErrorOf(error: unknown): AppErrorData | null {
  return error instanceof ConvexError && isAppErrorData(error.data)
    ? error.data
    : null;
}

/**
 * Something the user can quote to support that matches a server log line:
 * Convex puts its request id in unexpected errors ("[Request ID: …]"), and
 * Next gives server-render errors a digest.
 */
export function errorReference(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'digest' in error) {
    return String(error.digest);
  }
  if (error instanceof Error) {
    return /\[Request ID: ([^\]\s]+)\]/.exec(error.message)?.[1] ?? null;
  }
  return null;
}

/**
 * The one place unexpected client errors go. In production: one structured
 * line (no message, which can quote data), keyed by where it happened and
 * the reference. In development: the error itself, stack and all.
 *
 * A monitoring SDK (Sentry, Datadog RUM) plugs in here and nowhere else.
 */
export function reportError(error: unknown, source: string): void {
  if (appErrorOf(error)) return;
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[${source}]`, error);
    return;
  }
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'client.error',
      source,
      errorName: error instanceof Error ? error.name : typeof error,
      reference: errorReference(error),
      // Path only: a query string can carry personal data.
      path: typeof location === 'undefined' ? null : location.pathname,
    }),
  );
}
