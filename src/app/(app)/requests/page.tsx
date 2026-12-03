import type { Metadata } from 'next';

import { MyRequestsView } from '@/features/loans/my-requests-view';

export const metadata: Metadata = { title: 'My requests' };

// Rendered only once Convex confirms the session in the browser (AppShell),
// so dev-time instant-navigation validation cannot reach this segment.
export const instant = false;

export default function RequestsPage() {
  return <MyRequestsView />;
}
