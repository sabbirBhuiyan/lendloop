'use client';

import { api } from '@convex/_generated/api';
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import {
  Check,
  Inbox,
  PackageCheck,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

type Notices = FunctionReturnType<typeof api.loans.notices>;
type Notice = Notices['mine'][number];

type Message = {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: { label: string; href: string };
};

/** Long enough to read and reach the button. */
const NOTICE_MS = 9000;

// Only what the other person did: your own actions already show on screen.
function incomingMessage(
  loan: Notice,
  before?: Notice['status'],
): Message | null {
  if (!before && loan.status === 'requested') {
    return {
      icon: Inbox,
      title: `${loan.otherName} wants to borrow your ${loan.toolName}`,
      body: 'See their note and record, then approve or decline.',
      action: { label: 'Review', href: '/incoming' },
    };
  }
  if (before === 'requested' && loan.status === 'cancelled') {
    return {
      icon: Undo2,
      title: `${loan.otherName} withdrew their request`,
      body: `Your ${loan.toolName} is free for those days again.`,
    };
  }
  return null;
}

function mineMessage(loan: Notice, before?: Notice['status']): Message | null {
  if (before === 'requested' && loan.status === 'approved') {
    return {
      icon: Check,
      title: `${loan.otherName} approved your request`,
      body: `You’re borrowing the ${loan.toolName}. Arrange pickup with them.`,
      action: { label: 'See your loan', href: '/requests' },
    };
  }
  if (before === 'requested' && loan.status === 'declined') {
    return {
      icon: X,
      title: 'Your request wasn’t approved',
      body: `The ${loan.toolName} isn’t free for those days.`,
      action: { label: 'Browse the board', href: '/board' },
    };
  }
  if (before === 'approved' && loan.status === 'returned') {
    return {
      icon: PackageCheck,
      title: `${loan.otherName} marked the ${loan.toolName} returned`,
      body: 'Thanks for bringing it back.',
    };
  }
  return null;
}

/** Pops up when the other side of a loan acts while you're in the app. */
export function LoanNotices() {
  const notices = useQuery(api.loans.notices);
  const pathname = usePathname();
  const seen = useRef<Map<string, Notice['status']> | null>(null);
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!notices) return;
    const before = seen.current;
    seen.current = new Map(
      [...notices.mine, ...notices.incoming].map((loan) => [
        loan._id,
        loan.status,
      ]),
    );
    // The first answer is what was already there.
    if (!before) return;
    const messages = [
      ...notices.incoming.map((loan) =>
        incomingMessage(loan, before.get(loan._id)),
      ),
      ...notices.mine.map((loan) => mineMessage(loan, before.get(loan._id))),
    ].filter((message): message is Message => message !== null);
    for (const message of messages) {
      toast.custom(
        (id) => <LoanToast id={id} message={message} path={pathRef.current} />,
        {
          duration: NOTICE_MS,
          // The card styles itself; drop the Toaster's default look.
          style: {
            background: 'none',
            border: 0,
            padding: 0,
            boxShadow: 'none',
          },
        },
      );
    }
  }, [notices]);

  return null;
}

function LoanToast({
  id,
  message,
  path,
}: {
  id: string | number;
  message: Message;
  path: string;
}) {
  const Icon = message.icon;
  // No button to the page you're already on.
  const action =
    message.action && message.action.href !== path ? message.action : null;
  return (
    <div className="loan-toast">
      <span className="loan-toast-icon" aria-hidden>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="loan-toast-title">{message.title}</p>
        <p className="loan-toast-body">{message.body}</p>
        {action ? (
          <Link
            href={action.href}
            className="btn btn-sm mt-3"
            onClick={() => toast.dismiss(id)}
          >
            {action.label}
          </Link>
        ) : null}
      </div>
      <button
        type="button"
        className="loan-toast-close"
        aria-label="Dismiss"
        onClick={() => toast.dismiss(id)}
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
