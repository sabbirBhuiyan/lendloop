/**
 * Structured, single-line JSON logs (Convex log streams forward these to
 * Datadog/Axiom/etc. in production). Event names are stable; fields are
 * ids and enums only. Never pass emails, names, notes or secrets here.
 */
type Field = string | number | boolean | null | undefined;

function emit(
  level: 'info' | 'warn' | 'error',
  event: string,
  fields: Record<string, Field>,
): void {
  const line = JSON.stringify({ level, event, ...fields });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const log = {
  info: (event: string, fields: Record<string, Field> = {}) =>
    emit('info', event, fields),
  warn: (event: string, fields: Record<string, Field> = {}) =>
    emit('warn', event, fields),
  error: (event: string, fields: Record<string, Field> = {}) =>
    emit('error', event, fields),
};
