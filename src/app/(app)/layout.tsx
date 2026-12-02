import { auth } from '@clerk/nextjs/server';
import { Suspense } from 'react';

import { AppShell } from '@/components/app-shell';

export default function SignedInLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      {/* Session read is request-time, so it sits behind Suspense and the
          shell still prerenders (Cache Components). */}
      <Suspense fallback={null}>
        <RequireSession />
      </Suspense>
      <AppShell>{children}</AppShell>
    </>
  );
}

/** Redirects signed-out visitors to sign-in. UX only: Convex enforces access. */
async function RequireSession() {
  await auth.protect();
  return null;
}
