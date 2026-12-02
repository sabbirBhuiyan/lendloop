/**
 * Request signing shared by both directions of the n8n integration.
 *
 *   X-LendLoop-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256>
 *
 * Signed message: `${t}.${METHOD}.${path}.${rawBody}`
 *
 * - Binding method + path stops a signature captured for one endpoint from
 *   being replayed against another.
 * - The timestamp bounds replay to a short window; handlers are idempotent
 *   on top of that, so a replay inside the window is harmless.
 * - The exact raw body is signed. Never verify against re-serialised JSON.
 * - Verification accepts several secrets so a secret can be rotated without
 *   downtime (current + previous).
 *
 * Uses Web Crypto only, so it runs in the Convex runtime, Node and n8n.
 * The n8n Code nodes implement the same scheme (see n8n/README.md).
 */

export const SIGNATURE_HEADER = 'x-lendloop-signature';
export const EVENT_ID_HEADER = 'x-lendloop-event-id';
export const DEFAULT_TOLERANCE_SECONDS = 300;

const encoder = new TextEncoder();

export function canonicalMessage(
  timestamp: number,
  method: string,
  path: string,
  body: string,
): string {
  return `${timestamp}.${method.toUpperCase()}.${path}.${body}`;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(message),
  );
  return Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/** Constant-time comparison for equal-length hex digests. */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

export type SignInput = {
  secret: string;
  method: string;
  path: string;
  body: string;
  timestamp: number;
};

export async function signRequest(input: SignInput): Promise<string> {
  const digest = await hmacSha256Hex(
    input.secret,
    canonicalMessage(input.timestamp, input.method, input.path, input.body),
  );
  return `t=${input.timestamp},v1=${digest}`;
}

export type VerifyFailure = 'missing' | 'malformed' | 'expired' | 'mismatch';
export type VerifyResult = { ok: true } | { ok: false; reason: VerifyFailure };

export function parseSignatureHeader(
  header: string,
): { timestamp: number; digests: string[] } | null {
  let timestamp: number | null = null;
  const digests: string[] = [];
  for (const part of header.split(',')) {
    const [key, value] = part.trim().split('=', 2);
    if (!key || !value) return null;
    if (key === 't') {
      if (!/^\d{1,12}$/.test(value)) return null;
      timestamp = Number(value);
    } else if (key === 'v1') {
      if (!/^[0-9a-f]{64}$/.test(value)) return null;
      digests.push(value);
    }
  }
  return timestamp === null || digests.length === 0
    ? null
    : { timestamp, digests };
}

export async function verifyRequest(input: {
  secrets: readonly string[];
  header: string | null;
  method: string;
  path: string;
  body: string;
  nowSeconds: number;
  toleranceSeconds?: number;
}): Promise<VerifyResult> {
  if (!input.header) return { ok: false, reason: 'missing' };
  const parsed = parseSignatureHeader(input.header);
  if (!parsed) return { ok: false, reason: 'malformed' };

  const tolerance = input.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  if (Math.abs(input.nowSeconds - parsed.timestamp) > tolerance) {
    return { ok: false, reason: 'expired' };
  }

  const message = canonicalMessage(
    parsed.timestamp,
    input.method,
    input.path,
    input.body,
  );
  let matched = false;
  // Check every secret/digest pair without early exit to keep timing flat.
  for (const secret of input.secrets) {
    const expected = await hmacSha256Hex(secret, message);
    for (const digest of parsed.digests) {
      if (timingSafeEqualHex(expected, digest)) matched = true;
    }
  }
  return matched ? { ok: true } : { ok: false, reason: 'mismatch' };
}
