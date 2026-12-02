import { ConvexError } from 'convex/values';

/**
 * Stable error codes. Clients branch on `code`, never on message text.
 * Messages are safe to show to the user: no ids, no internals.
 */
export type AppErrorCode =
  | 'UNAUTHENTICATED'
  | 'USER_NOT_PROVISIONED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'LIMIT_REACHED'
  | 'RATE_LIMITED';

export type AppErrorData = { code: AppErrorCode; message: string };

export function appError(
  code: AppErrorCode,
  message: string,
): ConvexError<AppErrorData> {
  return new ConvexError({ code, message });
}

export function isAppErrorData(value: unknown): value is AppErrorData {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    'message' in value &&
    typeof value.code === 'string' &&
    typeof value.message === 'string'
  );
}
