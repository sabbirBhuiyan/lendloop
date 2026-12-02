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
import { BadgeCheck, LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { Logo } from './logo';
import { Badge, Button, Card, SkeletonList, cx } from './ui/primitives';

const NAV = [
  { href: '/board', label: 'Board' },
  { href: '/listings', label: 'My listings' },
  { href: '/requests', label: 'My requests' },
  { href: '/incoming', label: 'Incoming' },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
          <Logo />
          <Authenticated>
            <Nav />
            <div className="ml-auto flex items-center gap-3">
              <ViewerBadge />
              <UserButton />
            </div>
          </Authenticated>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <AuthLoading>
          <SkeletonList />
        </AuthLoading>
        <Unauthenticated>
          <SignedOutNotice />
        </Unauthenticated>
        <Authenticated>
          <EnsureUser>{children}</EnsureUser>
        </Authenticated>
      </main>
    </div>
  );
}

function Nav() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const items =
    me?.role === 'admin' ? [...NAV, { href: '/admin', label: 'Admin' }] : NAV;
  return (
    <nav aria-label="Main" className="-mx-2 flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const isActive = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={cx(
              'rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
              isActive
                ? 'bg-brand-50 text-brand-700'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ViewerBadge() {
  const me = useQuery(api.users.me);
  if (!me) return null;
  return (
    <div className="hidden items-center gap-2 sm:flex">
      {me.isTrustedLender ? (
        <Badge tone="green">
          <BadgeCheck className="size-3.5" aria-hidden /> Trusted lender
        </Badge>
      ) : null}
      {me.role === 'admin' ? <Badge tone="violet">Admin</Badge> : null}
    </div>
  );
}

/**
 * Provision/refresh the Convex user row from the Clerk token before
 * rendering pages that need it. Role is never sent from the client.
 */
function EnsureUser({ children }: { children: ReactNode }) {
  const sync = useMutation(api.users.syncCurrent);
  const me = useQuery(api.users.me);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    sync().catch(() => setHasFailed(true));
  }, [sync]);

  if (hasFailed) {
    return (
      <Card className="p-6 text-sm text-stone-700">
        We couldn’t set up your account. Please refresh the page.
      </Card>
    );
  }
  if (!me) return <SkeletonList />;
  return (
    <>
      {me.hasVerifiedEmail ? null : (
        <p className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          Add a verified email to your account to receive request notifications
          and reminders.
        </p>
      )}
      {children}
    </>
  );
}

function SignedOutNotice() {
  return (
    <Card className="mx-auto flex max-w-md flex-col items-center p-8 text-center">
      <LockKeyhole className="mb-3 size-6 text-stone-400" aria-hidden />
      <h1 className="font-semibold text-stone-900">Sign in to continue</h1>
      <p className="mt-1 mb-5 text-sm text-stone-600">
        The board, your listings and requests are only visible to signed-in
        neighbours.
      </p>
      <SignInButton mode="modal">
        <Button>Sign in to lend or borrow</Button>
      </SignInButton>
    </Card>
  );
}
