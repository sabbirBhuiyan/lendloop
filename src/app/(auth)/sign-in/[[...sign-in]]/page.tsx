import { SignIn } from '@clerk/nextjs';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AuthCardSkeleton } from '../../auth-card-skeleton';

export const metadata: Metadata = { title: 'Sign in' };

// Clerk's redirect_url (a shared tool's link, say) wins over the fallback.
export default function SignInPage() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignIn
        path="/sign-in"
        signUpUrl="/sign-up"
        fallbackRedirectUrl="/board"
      />
    </Suspense>
  );
}
