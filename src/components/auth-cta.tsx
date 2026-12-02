'use client';

import { SignInButton } from '@clerk/nextjs';
import { AuthLoading, Authenticated, Unauthenticated } from 'convex/react';
import Link from 'next/link';

import { cx } from './ui/primitives';

type Variant = 'hero' | 'nav' | 'band';

const KEY: Record<Variant, string> = {
  hero: 'btn btn-primary whitespace-nowrap',
  nav: 'btn btn-sm whitespace-nowrap',
  band: 'btn whitespace-nowrap',
};

/** The landing page's one action, driven by Convex's view of the session. */
export function AuthCta({ variant = 'hero' }: { variant?: Variant }) {
  return (
    <>
      <AuthLoading>
        <span
          aria-hidden
          className={cx(
            'bg-paper-3 inline-block animate-pulse rounded-[var(--radius-pill)] motion-reduce:animate-none',
            variant === 'nav' ? 'h-10 w-52' : 'h-12 w-60',
          )}
        />
      </AuthLoading>
      <Unauthenticated>
        <SignInButton mode="modal" forceRedirectUrl="/board">
          <button type="button" className={KEY[variant]}>
            Sign in to lend or borrow
          </button>
        </SignInButton>
      </Unauthenticated>
      <Authenticated>
        <Link href="/board" className={KEY[variant]}>
          Open the board
        </Link>
      </Authenticated>
    </>
  );
}
