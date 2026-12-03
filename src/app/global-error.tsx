'use client';

import { ErrorPanel } from '@/components/error-panel';
import { StandalonePage } from '@/components/standalone-page';

import './globals.css';

/**
 * Last resort: an error in the root layout itself (a provider failing to
 * start). It replaces that layout, so it brings its own document and styles.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col">
        <title>Something went wrong | LendLoop</title>
        <StandalonePage>
          <ErrorPanel
            error={error}
            retry={retry}
            source="route:global"
            home={{ href: '/', label: 'Back to the home page' }}
          />
        </StandalonePage>
      </body>
    </html>
  );
}
