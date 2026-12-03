import type { Metadata } from 'next';

import { IncomingView } from '@/features/loans/incoming-view';

export const metadata: Metadata = { title: 'Incoming requests' };

// Rendered only once Convex confirms the session in the browser (AppShell),
// so dev-time instant-navigation validation cannot reach this segment.
export const instant = false;

export default function IncomingPage() {
  return <IncomingView />;
}
