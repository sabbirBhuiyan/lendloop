'use client';

import { ErrorPanel } from '@/components/error-panel';
import { StandalonePage } from '@/components/standalone-page';

/** Public pages: an error below the root layout. */
export default function RootError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <StandalonePage>
      <ErrorPanel
        error={error}
        retry={retry}
        source="route:root"
        home={{ href: '/', label: 'Back to the home page' }}
      />
    </StandalonePage>
  );
}
