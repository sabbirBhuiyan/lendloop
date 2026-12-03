import { ConvexError } from 'convex/values';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { appError } from './errors';
import { errorFields, log, scrub } from './log';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('structured logs', () => {
  it('writes one JSON line per event, at the right level', () => {
    const info = vi.spyOn(console, 'log').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    log.info('loan.event_queued', { loanId: 'l1', attempt: 2 });
    log.error('outbox.dead_lettered', { outboxId: 'o1' });

    expect(JSON.parse(String(info.mock.calls[0]?.[0]))).toEqual({
      level: 'info',
      event: 'loan.event_queued',
      loanId: 'l1',
      attempt: 2,
    });
    expect(JSON.parse(String(error.mock.calls[0]?.[0]))).toMatchObject({
      level: 'error',
      event: 'outbox.dead_lettered',
    });
  });

  it('redacts fields that name personal data or secrets, whatever the value', () => {
    expect(
      scrub({
        email: 'sam@example.com',
        displayName: 'Sam',
        note: 'Need it for a shelf.',
        reason: 'Spam listing',
        secret: 'x'.repeat(40),
        signature: 't=1,v1=abc',
        loanId: 'l1',
      }),
    ).toEqual({
      email: '[redacted]',
      displayName: '[redacted]',
      note: '[redacted]',
      reason: '[redacted]',
      secret: '[redacted]',
      signature: '[redacted]',
      loanId: 'l1',
    });
  });

  it('masks an email address that slips into any other field', () => {
    expect(
      scrub({ detail: 'bounce for sam.lee+tools@example.co.uk at 09:00' }),
    ).toEqual({ detail: 'bounce for [email] at 09:00' });
  });

  it('drops undefined fields and keeps numbers and booleans as they are', () => {
    expect(scrub({ a: undefined, b: 0, c: false, d: null })).toEqual({
      b: 0,
      c: false,
      d: null,
    });
  });
});

describe('errorFields', () => {
  it('keeps the stable code of an app error and never its message', () => {
    const fields = errorFields(appError('CONFLICT', 'Those dates are taken.'));
    expect(fields).toEqual({ errorName: 'ConvexError', errorCode: 'CONFLICT' });
    expect(JSON.stringify(fields)).not.toContain('dates');
  });

  it('keeps only the class of anything else', () => {
    expect(errorFields(new TypeError('secret detail'))).toEqual({
      errorName: 'TypeError',
    });
    expect(errorFields(new ConvexError('plain string data'))).toEqual({
      errorName: 'ConvexError',
    });
    expect(errorFields('a thrown string')).toEqual({ errorName: 'string' });
  });
});
