import { describe, expect, it } from 'vitest';

import {
  parseSignatureHeader,
  signRequest,
  timingSafeEqualHex,
  verifyRequest,
} from './signature';

const SECRET = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const NOW = 1_780_000_000;
const request = { method: 'POST', path: '/n8n/reminders', body: '{"a":1}' };

async function signed(
  overrides: Partial<{ secret: string; timestamp: number }> = {},
) {
  return signRequest({
    secret: overrides.secret ?? SECRET,
    timestamp: overrides.timestamp ?? NOW,
    ...request,
  });
}

describe('request signatures', () => {
  it('matches a known HMAC-SHA256 vector (keeps n8n Code nodes compatible)', async () => {
    // printf '%s' '1780000000.POST./n8n/reminders.{"a":1}' \
    //   | openssl dgst -sha256 -hmac "$(printf 'a%.0s' {1..40})"
    expect(await signed()).toBe(
      't=1780000000,v1=d6979a8704e602aecf7f0f909e9566f4ac60fd187af8e58c2776936342cb9d92',
    );
  });

  it('accepts a valid signature', async () => {
    const result = await verifyRequest({
      secrets: [SECRET],
      header: await signed(),
      nowSeconds: NOW + 10,
      ...request,
    });
    expect(result).toEqual({ ok: true });
  });

  it('accepts the previous secret during rotation', async () => {
    const result = await verifyRequest({
      secrets: [OTHER, SECRET],
      header: await signed(),
      nowSeconds: NOW,
      ...request,
    });
    expect(result.ok).toBe(true);
  });

  it.each([
    ['tampered body', { body: '{"a":2}' }],
    ['different path', { path: '/n8n/notifications' }],
    ['different method', { method: 'GET' }],
  ])('rejects a %s', async (_label, change) => {
    const result = await verifyRequest({
      secrets: [SECRET],
      header: await signed(),
      nowSeconds: NOW,
      ...request,
      ...change,
    });
    expect(result).toEqual({ ok: false, reason: 'mismatch' });
  });

  it('rejects the wrong secret', async () => {
    const result = await verifyRequest({
      secrets: [SECRET],
      header: await signed({ secret: OTHER }),
      nowSeconds: NOW,
      ...request,
    });
    expect(result).toEqual({ ok: false, reason: 'mismatch' });
  });

  it('rejects stale and future timestamps (replay window)', async () => {
    for (const skew of [301, -301]) {
      const result = await verifyRequest({
        secrets: [SECRET],
        header: await signed(),
        nowSeconds: NOW + skew,
        ...request,
      });
      expect(result).toEqual({ ok: false, reason: 'expired' });
    }
  });

  it.each([
    [null, 'missing'],
    ['', 'missing'],
    ['garbage', 'malformed'],
    ['t=abc,v1=00', 'malformed'],
    [`t=${NOW}`, 'malformed'],
    [`v1=${'0'.repeat(64)}`, 'malformed'],
  ])('rejects header %j as %s', async (header, reason) => {
    const result = await verifyRequest({
      secrets: [SECRET],
      header,
      nowSeconds: NOW,
      ...request,
    });
    expect(result).toEqual({ ok: false, reason });
  });

  it('parses multiple v1 digests', () => {
    const parsed = parseSignatureHeader(
      `t=1,v1=${'a'.repeat(64)},v1=${'b'.repeat(64)}`,
    );
    expect(parsed?.digests).toHaveLength(2);
  });

  it('compares digests in constant time and length-safely', () => {
    expect(timingSafeEqualHex('abcd', 'abcd')).toBe(true);
    expect(timingSafeEqualHex('abcd', 'abce')).toBe(false);
    expect(timingSafeEqualHex('abcd', 'abc')).toBe(false);
  });
});
