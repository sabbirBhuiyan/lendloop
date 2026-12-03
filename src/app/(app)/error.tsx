'use client';

import { ErrorPanel } from '@/components/error-panel';

/**
 * Signed-in pages. Inside the app shell, so the header and navigation stay
 * usable. Typical causes: a live query refused because access changed while
 * the page was open (admin rights revoked, session ended), or a server error.
 */
export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <ErrorPanel
      error={error}
      retry={retry}
      source="route:app"
      home={{ href: '/board', label: 'Back to the board' }}
    />
  );
}
