import { ConvexError } from 'convex/values';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { appErrorOf, errorReference, reportError } from './report-error';
import { errorMessage } from './use-perform';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const taken = new ConvexError({
  code: 'CONFLICT',
  message: 'Those dates are taken.',
});
const serverError = new Error(
  '[CONVEX M(loans:request)] [Request ID: 7f3a2c19d0e4b5a6] Server Error',
);

describe('client error handling', () => {
  it('tells an app error (a rule said no) from an unexpected one', () => {
    expect(appErrorOf(taken)).toEqual({
      code: 'CONFLICT',
      message: 'Those dates are taken.',
    });
    expect(appErrorOf(serverError)).toBeNull();
    expect(appErrorOf(new ConvexError('no code'))).toBeNull();
    expect(appErrorOf('thrown string')).toBeNull();
  });

  it('shows the user an app error’s own message, and never internals', () => {
    expect(errorMessage(taken)).toBe('Those dates are taken.');
    expect(errorMessage(serverError)).toBe(
      'Something went wrong. Please try again.',
    );
  });

  it('finds a reference that matches a server log line', () => {
    expect(errorReference(serverError)).toBe('7f3a2c19d0e4b5a6');
    expect(
      errorReference(Object.assign(new Error('x'), { digest: '42' })),
    ).toBe('42');
    expect(errorReference(new Error('no reference'))).toBeNull();
    expect(errorReference(null)).toBeNull();
  });

  it('reports only unexpected errors, as one line without the message in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    reportError(taken, 'action:request');
    expect(spy).not.toHaveBeenCalled();

    reportError(serverError, 'action:request');
    expect(spy).toHaveBeenCalledTimes(1);
    const line = String(spy.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toMatchObject({
      level: 'error',
      event: 'client.error',
      source: 'action:request',
      errorName: 'Error',
      reference: '7f3a2c19d0e4b5a6',
    });
    expect(line).not.toContain('Server Error');
  });
});
