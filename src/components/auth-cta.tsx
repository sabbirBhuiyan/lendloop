'use client';

import { SignInButton } from '@clerk/nextjs';
import { AuthLoading, Authenticated, Unauthenticated } from 'convex/react';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import { Button, cx } from './ui/primitives';

/** Landing-page call to action, driven by Convex's view of the session. */
export function AuthCta({ compact = false }: { compact?: boolean }) {
  return (
    <>
      <AuthLoading>
        <span
          className={cx(
            'inline-block animate-pulse rounded-lg bg-stone-200',
            compact ? 'h-9 w-28' : 'h-11 w-56',
          )}
        />
      </AuthLoading>
      <Unauthenticated>
        <SignInButton mode="modal" forceRedirectUrl="/board">
          <Button
            size={compact ? 'sm' : 'md'}
            variant={compact ? 'secondary' : 'primary'}
          >
            Sign in to lend or borrow
            {compact ? null : <ArrowRight className="size-4" aria-hidden />}
          </Button>
        </SignInButton>
      </Unauthenticated>
      <Authenticated>
        <Link
          href="/board"
          className={cx(
            'bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-1.5 rounded-lg font-medium text-white shadow-sm',
            compact ? 'min-h-9 px-3 text-sm' : 'min-h-11 px-4 text-sm',
          )}
        >
          Open the board <ArrowRight className="size-4" aria-hidden />
        </Link>
      </Authenticated>
    </>
  );
}
