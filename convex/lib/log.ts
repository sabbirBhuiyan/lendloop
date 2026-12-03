import { ConvexError } from 'convex/values';
import { isAppErrorData } from './errors';

/**
 * Structured, single-line JSON logs (Convex log streams forward these to
 * Datadog/Axiom/etc. in production). Event names are stable and dotted
 * (`area.what_happened`); fields are ids, enums, counts and durations.
 *
 * Never pass emails, names, notes or secrets. As a backstop, fields whose
 * key names personal data or a secret are dropped, and any value that looks
 * like an email address is masked, so one careless call cannot leak either
 * into a log pipeline.
 */
type Field = string | number | boolean | null | undefined;
export type LogFields = Record<string, Field>;

const DENIED_KEYS =
  /^(email|e-?mail|name|displayName|firstName|lastName|note|reason|message|secret|token|signature|password|authorization|cookie)$/i;
const EMAIL = /[^\s@"]+@[^\s@"]+\.[^\s@"]+/g;

export function scrub(fields: LogFields): LogFields {
  const safe: LogFields = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    if (DENIED_KEYS.test(key)) {
      safe[key] = '[redacted]';
      continue;
    }
    safe[key] =
      typeof value === 'string' ? value.replace(EMAIL, '[email]') : value;
  }
  return safe;
}

function emit(
  level: 'info' | 'warn' | 'error',
  event: string,
  fields: LogFields,
): void {
  const line = JSON.stringify({ level, event, ...scrub(fields) });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const log = {
  info: (event: string, fields: LogFields = {}) => emit('info', event, fields),
  warn: (event: string, fields: LogFields = {}) => emit('warn', event, fields),
  error: (event: string, fields: LogFields = {}) =>
    emit('error', event, fields),
};

/**
 * What to log about a caught error: its class and, for app errors, the
 * stable code. Never the message, which can quote user input or data.
 */
export function errorFields(error: unknown): LogFields {
  if (error instanceof ConvexError && isAppErrorData(error.data)) {
    return { errorName: 'ConvexError', errorCode: error.data.code };
  }
  return {
    errorName: error instanceof Error ? error.name : typeof error,
  };
}
