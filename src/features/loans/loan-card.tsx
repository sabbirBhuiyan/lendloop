'use client';

import type {
  ActivityKind,
  LoanStatus,
  ToolCategory,
} from '@convex/lib/domain';
import { BadgeCheck, Bot } from 'lucide-react';
import type { ReactNode } from 'react';

import { CategoryIcon } from '@/components/category-icon';
import { Badge, Card } from '@/components/ui/primitives';
import {
  activityLabel,
  formatPeriod,
  STATUS_TONE,
  timeAgo,
} from '@/lib/format';

type Phase = 'pending' | 'upcoming' | 'active' | 'overdue' | 'closed';

const PHASE_LABEL: Partial<
  Record<Phase, { text: string; tone: 'amber' | 'red' | 'green' | 'blue' }>
> = {
  upcoming: { text: 'Upcoming', tone: 'blue' },
  active: { text: 'On loan', tone: 'amber' },
  overdue: { text: 'Overdue', tone: 'red' },
};

const STATUS_LABEL: Record<LoanStatus, string> = {
  requested: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Withdrawn',
  returned: 'Returned',
};

export type LoanCardData = {
  startDate: string;
  endDate: string;
  status: LoanStatus;
  phase: Phase;
  tool: { name: string; category: ToolCategory; isListed: boolean } | null;
  activity: {
    kind: ActivityKind;
    recipient?: 'lender' | 'borrower';
    channel?: string;
    occurredAt: number;
  }[];
};

export function LoanCard({
  loan,
  counterpart,
  detail,
  actions,
}: {
  loan: LoanCardData;
  counterpart: { label: string; displayName: string; isTrustedLender: boolean };
  detail?: ReactNode;
  actions?: ReactNode;
}) {
  const phase =
    loan.status === 'approved' ? PHASE_LABEL[loan.phase] : undefined;
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start gap-3">
        {loan.tool ? <CategoryIcon category={loan.tool.category} /> : null}
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-stone-900">
            {loan.tool?.name ?? 'Deleted tool'}
            {loan.tool && !loan.tool.isListed ? (
              <span className="ml-2 text-xs font-normal text-stone-500">
                (no longer listed)
              </span>
            ) : null}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-stone-600">
            <span>{formatPeriod(loan.startDate, loan.endDate)}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              {counterpart.label} {counterpart.displayName}
              {counterpart.isTrustedLender ? (
                <BadgeCheck
                  className="text-brand-600 size-4"
                  aria-label="Trusted lender"
                />
              ) : null}
            </span>
          </p>
        </div>
        <div className="flex gap-1.5">
          {phase ? <Badge tone={phase.tone}>{phase.text}</Badge> : null}
          <Badge tone={STATUS_TONE[loan.status]}>
            {STATUS_LABEL[loan.status]}
          </Badge>
        </div>
      </div>

      {detail ? (
        <div className="mt-3 text-sm text-stone-700">{detail}</div>
      ) : null}

      {loan.activity.length > 0 ? (
        <ul
          className="mt-4 space-y-1.5 border-t border-stone-100 pt-3"
          aria-label="Automation activity"
        >
          {loan.activity.map((item) => {
            const label = activityLabel(item);
            return (
              <li
                key={`${item.kind}-${item.occurredAt}`}
                className="flex items-center gap-2 text-xs text-stone-600"
              >
                <Bot className="size-3.5 text-stone-400" aria-hidden />
                <span
                  className={label.tone === 'red' ? 'text-red-700' : undefined}
                >
                  {label.text}
                </span>
                <span className="text-stone-400">
                  ·{' '}
                  <time dateTime={new Date(item.occurredAt).toISOString()}>
                    {timeAgo(item.occurredAt)}
                  </time>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      {actions ? (
        <div className="mt-4 flex flex-wrap justify-end gap-2">{actions}</div>
      ) : null}
    </Card>
  );
}
