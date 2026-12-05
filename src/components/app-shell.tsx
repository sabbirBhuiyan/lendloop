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
import {
  BadgeCheck,
  Inbox,
  LayoutGrid,
  Package,
  Send,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

import { LoanNotices } from '@/features/loans/loan-notices';
import { appErrorOf, reportError } from '@/lib/report-error';

import { ConnectionNotice } from './connection-notice';
import { Logo } from './logo';
import { HowLoansWork, SiteFooter } from './site-sections';
import { PillMarker, usePillMarker } from './ui/pill-marker';
import { Button, Chip, EmptyState, SkeletonRows, cx } from './ui/primitives';

type NavItem = {
  href: string;
  label: string;
  /** The tab bar's label, where the full one won't fit a phone. */
  short: string;
  /** Shown instead of `label` on wide screens. */
  wide?: string;
  icon: LucideIcon;
};

const NAV: readonly NavItem[] = [
  { href: '/board', label: 'Board', short: 'Board', icon: LayoutGrid },
  { href: '/listings', label: 'My listings', short: 'Listings', icon: Package },
  { href: '/requests', label: 'My requests', short: 'Requests', icon: Send },
  {
    href: '/incoming',
    label: 'Incoming',
    short: 'Incoming',
    wide: 'Incoming requests',
    icon: Inbox,
  },
];
const ADMIN: NavItem = {
  href: '/admin',
  label: 'Admin',
  short: 'Admin',
  icon: ShieldCheck,
};

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell flex min-h-full flex-1 flex-col">
      <header className="border-ink bg-paper sticky top-0 z-[var(--z-sticky-nav)] border-b">
        <div className="container flex h-16 items-center gap-6">
          <Logo />
          <Authenticated>
            <TopNav />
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
          {/* Someone new from a shared link learns what this is first. */}
          <section
            aria-labelledby="how-heading"
            className="mt-[var(--section-gap-s)]"
          >
            <HowLoansWork headingId="how-heading" />
          </section>
        </Unauthenticated>
        <Authenticated>
          <EnsureUser>
            {children}
            <LoanNotices />
          </EnsureUser>
        </Authenticated>
      </main>
      <Authenticated>
        <TabBar />
      </Authenticated>
      <Unauthenticated>
        <SiteFooter />
      </Unauthenticated>
      <ConnectionNotice />
    </div>
  );
}

/** The signed-in destinations, the current one, and requests waiting on me. */
function useNav() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  // Only once the account row exists: before that the query would refuse.
  const incoming = useQuery(api.loans.listIncoming, me ? {} : 'skip');
  const waiting =
    incoming?.filter((loan) => loan.status === 'requested').length ?? 0;
  const items = me?.role === 'admin' ? [...NAV, ADMIN] : NAV;
  const isCurrent = (item: NavItem) => pathname.startsWith(item.href);
  return { pathname, items, isCurrent, waiting };
}

/** Tablet and up: tabs in the header, next to the logo. */
function TopNav() {
  const { pathname, items, isCurrent, waiting } = useNav();
  const navRef = usePillMarker<HTMLElement>(`${pathname}:${items.length}`);
  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className="scroll-row relative -mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 py-1 max-md:hidden"
    >
      <PillMarker />
      {items.map((item) => {
        const isActive = isCurrent(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={cx(
              'pill-tab relative inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-pill)] px-3 text-sm font-medium whitespace-nowrap transition-colors duration-[var(--dur-micro)]',
              !isActive && 'text-muted hover:bg-paper-3 hover:text-ink',
            )}
          >
            {item.wide ? (
              <>
                <span className="xl:hidden">{item.label}</span>
                <span className="max-xl:hidden">{item.wide}</span>
              </>
            ) : (
              item.label
            )}
            {item.href === '/incoming' ? <Waiting count={waiting} /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Phones: the destinations move to a bar at the bottom, in thumb reach, each
 * with an icon and a short label. The current one gets the same tangerine
 * pill as the header tabs, behind its icon, and it slides between tabs.
 */
function TabBar() {
  const { pathname, items, isCurrent, waiting } = useNav();
  const rowRef = usePillMarker<HTMLDivElement>(
    `${pathname}:${items.length}`,
    '.tab-bar-icon',
  );
  return (
    <nav aria-label="Main" className="tab-bar md:hidden">
      <div
        ref={rowRef}
        className="tab-bar-row"
        style={{ '--tabs': items.length } as CSSProperties}
      >
        <PillMarker />
        {items.map((item) => {
          const isActive = isCurrent(item);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className="tab-bar-item"
            >
              <span className="tab-bar-icon">
                <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                {item.href === '/incoming' ? (
                  <Waiting count={waiting} isBadge />
                ) : null}
              </span>
              <span className="tab-bar-label">{item.short}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** How many requests wait for my answer; nothing when none do. */
function Waiting({
  count,
  isBadge = false,
}: {
  count: number;
  isBadge?: boolean;
}) {
  if (count === 0) return null;
  return (
    <span className={isBadge ? 'tab-bar-badge num' : 'nav-count num'}>
      {count > 9 ? '9+' : count}
      <span className="visually-hidden"> waiting</span>
    </span>
  );
}

function ViewerChips() {
  const me = useQuery(api.users.me);
  if (!me?.isTrustedLender) return null;
  // Admin needs no chip: the Admin tab says it. Wide screens only.
  return (
    <Chip tone="in" className="max-lg:hidden">
      <BadgeCheck className="size-3.5" aria-hidden /> Trusted Lender
    </Chip>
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
  const searchParams = useSearchParams();
  const isSharedTool = searchParams.has('tool');
  // Back to this exact page (a shared tool's link included) after either.
  const [here] = useState(() => window.location.href);
  return (
    <div className="entry fade-in mx-auto max-w-md">
      <div className="entry-head">
        <h1 className="text-paper font-body text-md font-medium tracking-normal">
          {isSharedTool ? 'A neighbour shared a tool' : 'Sign in to continue'}
        </h1>
      </div>
      <div className="p-6">
        <p className="mb-6">
          {isSharedTool
            ? 'Sign in or create an account to see it. Listings are only visible to signed-in neighbours.'
            : 'The board, your listings and your requests are only visible to signed-in neighbours.'}
        </p>
        <SignInButton
          mode="modal"
          forceRedirectUrl={here}
          signUpForceRedirectUrl={here}
        >
          <button type="button" className="btn btn-primary whitespace-nowrap">
            Sign in to lend or borrow
          </button>
        </SignInButton>
      </div>
    </div>
  );
}
