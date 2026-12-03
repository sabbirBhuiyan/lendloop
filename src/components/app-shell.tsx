'use client';

import { SignInButton, UserButton } from '@clerk/nextjs';
import { api } from '@convex/_generated/api';
import {
  AuthLoading,
  Authenticated,
  Unauthenticated,
  useMutation,
  useQuery,
} from 'convex/react';
import { BadgeCheck } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { appErrorOf, reportError } from '@/lib/report-error';

import { ConnectionNotice } from './connection-notice';
import { Logo } from './logo';
import { PillMarker, usePillMarker } from './ui/pill-marker';
import { Button, Chip, EmptyState, SkeletonRows, cx } from './ui/primitives';

const NAV = [
  { href: '/board', label: 'Board' },
  { href: '/listings', label: 'My listings' },
  { href: '/requests', label: 'My requests' },
  { href: '/incoming', label: 'Incoming' },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-ink bg-paper sticky top-0 z-[var(--z-sticky-nav)] border-b">
        <div className="container flex h-16 items-center gap-3 sm:gap-6">
          <Logo isCompactOnMobile />
          <Authenticated>
            <Nav />
            <div className="ml-auto flex items-center gap-3">
              <ViewerChips />
              <UserButton />
            </div>
          </Authenticated>
        </div>
      </header>
      <main className="container flex-1 py-10">
        <AuthLoading>
          <SkeletonRows />
        </AuthLoading>
        <Unauthenticated>
          <SignedOutNotice />
        </Unauthenticated>
        <Authenticated>
          <EnsureUser>{children}</EnsureUser>
        </Authenticated>
      </main>
      <ConnectionNotice />
    </div>
  );
}

function Nav() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const items =
    me?.role === 'admin' ? [...NAV, { href: '/admin', label: 'Admin' }] : NAV;
  const navRef = usePillMarker<HTMLElement>(`${pathname}:${items.length}`);
  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className="scroll-row relative -mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 py-1"
    >
      <PillMarker />
      {items.map((item) => {
        const isActive = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            // On a phone the tab row scrolls; keep the current tab in view.
            ref={(node) => {
              if (isActive)
                node?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }}
            className={cx(
              'pill-tab relative inline-flex min-h-10 items-center rounded-[var(--radius-pill)] px-3 text-sm font-medium whitespace-nowrap transition-colors duration-[var(--dur-micro)]',
              !isActive && 'text-muted hover:bg-paper-3 hover:text-ink',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ViewerChips() {
  const me = useQuery(api.users.me);
  if (!me) return null;
  return (
    <div className="hidden items-center gap-2 md:flex">
      {me.isTrustedLender ? (
        <Chip tone="in">
          <BadgeCheck className="size-3.5" aria-hidden /> Trusted lender
        </Chip>
      ) : null}
      {me.role === 'admin' ? <Chip tone="ink">Admin</Chip> : null}
    </div>
  );
}

/**
 * Provision or refresh the Convex user row from the Clerk token before
 * rendering pages that need it. Role is never sent from the client.
 */
function EnsureUser({ children }: { children: ReactNode }) {
  const sync = useMutation(api.users.syncCurrent);
  const me = useQuery(api.users.me);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    sync().catch((error: unknown) => {
      reportError(error, 'account.sync');
      if (isCurrent) setFailure({ error });
    });
    return () => {
      isCurrent = false;
    };
  }, [sync, attempt]);

  if (failure) {
    return (
      <div role="alert">
        <EmptyState
          title="We couldn’t set up your account"
          action={
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setFailure(null);
                setAttempt((count) => count + 1);
              }}
            >
              Try again
            </Button>
          }
        >
          {appErrorOf(failure.error)?.message ??
            'Check your connection, then try again.'}
        </EmptyState>
      </div>
    );
  }
  if (!me) return <SkeletonRows />;
  return (
    <div className="page-enter">
      {me.hasVerifiedEmail ? null : (
        <p className="sheet border-l-accent mb-8 border-l-4 px-5 py-4">
          Add a verified email to your account to receive request notifications
          and reminders.
        </p>
      )}
      {children}
    </div>
  );
}

function SignedOutNotice() {
  return (
    <div className="entry mx-auto max-w-md">
      <div className="entry-head">
        <h1 className="text-paper font-body text-md font-medium tracking-normal">
          Sign in to continue
        </h1>
      </div>
      <div className="p-6">
        <p className="mb-6">
          The board, your listings and your requests are only visible to
          signed-in neighbours.
        </p>
        <SignInButton mode="modal">
          <button type="button" className="btn btn-primary whitespace-nowrap">
            Sign in to lend or borrow
          </button>
        </SignInButton>
      </div>
    </div>
  );
}
