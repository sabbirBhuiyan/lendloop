'use client';

import { api } from '@convex/_generated/api';
import { useQuery } from 'convex/react';
import {
  CalendarClock,
  CircleCheck,
  Hourglass,
  MailX,
  PlugZap,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { SectionHeading } from '@/components/ui/primitives';
import { timeAgo } from '@/lib/format';

/** The README's alert threshold for a stuck queue. */
const STUCK_AFTER_MS = 10 * 60_000;

type Item = {
  key: string;
  icon: LucideIcon;
  value: string;
  label: string;
  hint: string;
  onGo: () => void;
};

/** Scrolls to a section and moves focus there, so keyboard users land too. */
function goTo(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const isReduced = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  target.scrollIntoView({
    behavior: isReduced ? 'auto' : 'smooth',
    block: 'start',
  });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

/** Re-renders each minute, so "waiting 12 minutes" stays true. */
function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** What needs an admin now, each linking to where it's dealt with. */
export function AttentionStrip({ onOverdue }: { onOverdue: () => void }) {
  const attention = useQuery(api.admin.attention);
  const now = useMinute();
  if (!attention) return null;

  const shown = (count: number) =>
    count > attention.cap ? `${attention.cap}+` : String(count);
  const items: Item[] = [];
  if (!attention.isWebhookConfigured) {
    items.push({
      key: 'webhook',
      icon: PlugZap,
      value: 'Off',
      label: 'Notification webhook',
      hint: 'Events wait in the queue until it’s set up.',
      onGo: () => goTo('automation-heading'),
    });
  }
  if (attention.failedDeliveries > 0) {
    items.push({
      key: 'deliveries',
      icon: MailX,
      value: shown(attention.failedDeliveries),
      label: 'Failed deliveries',
      hint: 'n8n couldn’t send these. Fix the cause, then retry.',
      onGo: () => goTo('failed-deliveries'),
    });
  }
  if (attention.recentFailedRuns > 0) {
    items.push({
      key: 'runs',
      icon: Workflow,
      value: shown(attention.recentFailedRuns),
      label: 'Failed n8n runs',
      hint: 'In the last 7 days, reported by the error workflow.',
      onGo: () => goTo('failed-runs'),
    });
  }
  if (
    attention.oldestQueuedSince !== null &&
    now - attention.oldestQueuedSince > STUCK_AFTER_MS
  ) {
    items.push({
      key: 'queue',
      icon: Hourglass,
      value: timeAgo(attention.oldestQueuedSince, now).replace(' ago', ''),
      label: 'Oldest notification waiting',
      hint: 'Over 10 minutes in the queue. Check n8n is reachable.',
      onGo: () => goTo('automation-heading'),
    });
  }
  if (attention.overdueLoans > 0) {
    items.push({
      key: 'overdue',
      icon: CalendarClock,
      value: shown(attention.overdueLoans),
      label: attention.overdueLoans === 1 ? 'Overdue loan' : 'Overdue loans',
      hint: 'Reminders go out daily. The lender marks each one returned.',
      onGo: () => {
        onOverdue();
        goTo('loans-heading');
      },
    });
  }

  return (
    <section aria-labelledby="attention-heading">
      <SectionHeading
        id="attention-heading"
        title="Needs your attention"
        count={items.length > 0 ? items.length : undefined}
      />
      {items.length === 0 ? (
        <p className="sheet flex items-center gap-3 px-5 py-4">
          <CircleCheck className="text-green size-5 flex-none" aria-hidden />
          <span>
            <span className="text-ink font-medium">All clear.</span> Deliveries
            are flowing, no n8n run failed this week, and no loan is overdue.
          </span>
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.key} className="flex max-lg:odd:last:col-span-2">
              <button
                type="button"
                className="attention-item"
                onClick={item.onGo}
              >
                <span className="attention-icon" aria-hidden>
                  <item.icon className="size-4" />
                </span>
                <span className="font-display text-ink text-2xl leading-none font-semibold sm:text-3xl">
                  {item.value}
                </span>
                <span className="text-ink font-medium">{item.label}</span>
                {/* Phones keep the cards short; screen readers still hear it. */}
                <span className="text-sm max-sm:sr-only">{item.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
