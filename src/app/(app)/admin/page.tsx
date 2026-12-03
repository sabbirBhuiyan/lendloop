import type { Metadata } from 'next';

import { AdminView } from '@/features/admin/admin-view';

export const metadata: Metadata = { title: 'Admin', robots: { index: false } };

// Rendered only once Convex confirms the session in the browser (AppShell),
// so dev-time instant-navigation validation cannot reach this segment.
export const instant = false;

export default function AdminPage() {
  return <AdminView />;
}
