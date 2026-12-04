import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';

// Signed-in pages hold neighbours' first names and loans: never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Signed out, the shell shows its own sign-in card in place of the page, so
// a shared link survives sign-in. Convex enforces access either way.
export default function SignedInLayout({ children }: LayoutProps<'/'>) {
  return <AppShell>{children}</AppShell>;
}
