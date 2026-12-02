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
 * Run a mutation with pending state, duplicate-submit protection and
 * consistent success/error toasts. Server errors carry a stable code and a
 * user-safe message (see convex/lib/errors.ts).
 */
export function usePerform() {
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const perform = useCallback(
    async <T>(
      key: string,
      run: () => Promise<T>,
      successMessage?: string,
    ): Promise<{ ok: true; value: T } | { ok: false }> => {
      setPendingKey(key);
      try {
        const value = await run();
        if (successMessage) toast.success(successMessage);
        return { ok: true, value };
      } catch (error: unknown) {
        toast.error(errorMessage(error));
        return { ok: false };
      } finally {
        setPendingKey(null);
      }
    },
    [],
  );

  return {
    perform,
    isPending: (key: string) => pendingKey === key,
    isBusy: pendingKey !== null,
  };
}
