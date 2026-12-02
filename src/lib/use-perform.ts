'use client';

import { isAppErrorData } from '@convex/lib/errors';
import { ConvexError } from 'convex/values';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';

export function errorMessage(error: unknown): string {
  if (error instanceof ConvexError && isAppErrorData(error.data)) {
    return error.data.message;
  }
  // Unexpected errors: never surface internals to the user.
  return 'Something went wrong. Please try again.';
}

/**
 * Run a mutation with pending state and duplicate-submit protection.
 *
 * Success needs no message: Convex queries are live, so the result itself
 * appears on screen (the row moves, the chip changes). Failures carry a
 * stable code and a user-safe message (convex/lib/errors.ts): shown inline
 * when `inline` is set (forms), otherwise as a toast (row actions).
 */
export function usePerform({ inline = false }: { inline?: boolean } = {}) {
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const perform = useCallback(
    async <T>(
      key: string,
      run: () => Promise<T>,
    ): Promise<{ ok: true; value: T } | { ok: false }> => {
      setPendingKey(key);
      setError(null);
      try {
        return { ok: true, value: await run() };
      } catch (caught: unknown) {
        const message = errorMessage(caught);
        if (inline) setError(message);
        else toast.error(message);
        return { ok: false };
      } finally {
        setPendingKey(null);
      }
    },
    [inline],
  );

  return {
    perform,
    error,
    clearError: () => setError(null),
    isPending: (key: string) => pendingKey === key,
    isBusy: pendingKey !== null,
  };
}
