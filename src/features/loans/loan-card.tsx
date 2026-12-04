'use client';

import type { LoanStatus, ToolCategory } from '@convex/lib/domain';
import { CATEGORY_LABELS } from '@convex/lib/domain';
import { BadgeCheck } from 'lucide-react';
import type { ReactNode } from 'react';

import { ToolCover, type ToolPhoto } from '@/components/tool-photo';
import { Chip, cx } from '@/components/ui/primitives';
import { Period } from '@/features/shared/period';
import {
  activityLabel,
  loanChip,
  timeAgo,
  type ActivityItem,
  type ActivityViewer,
} from '@/lib/format';

type Phase = 'pending' | 'upcoming' | 'active' | 'overdue' | 'closed';

export type LoanRowData = {
  startDate: string;
  endDate: string;
  status: LoanStatus;
  phase: Phase;
  tool: {
    name: string;
    category: ToolCategory;
    isListed: boolean;
    cover: ToolPhoto | null;
  } | null;
  activity: ActivityItem[];
};

/** The tool, its dates and the other party, as a table cell. */
export function LoanToolCell({
  loan,
  person,
  children,
}: {
  loan: LoanRowData;
  person: { label: string; displayName: string; isTrustedLender: boolean };
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      {loan.tool ? (
        <ToolCover
          name={loan.tool.name}
          category={loan.tool.category}
          photos={loan.tool.cover ? [loan.tool.cover] : []}
        />
      ) : null}
      <div className="min-w-0">
        <p className="text-ink font-medium">
          {loan.tool?.name ?? 'Deleted tool'}
          {loan.tool && !loan.tool.isListed ? (
            <span className="text-muted ml-2 text-sm font-normal">
              no longer listed
            </span>
          ) : null}
        </p>
        <p className="text-sm">
          {loan.tool ? `${CATEGORY_LABELS[loan.tool.category]}, ` : ''}
          {person.label}{' '}
          <span className="text-ink-2 inline-flex items-center gap-1">
            {person.displayName}
            {person.isTrustedLender ? (
              <BadgeCheck
                className="text-green size-3.5"
                aria-label="Trusted lender"
              />
            ) : null}
          </span>
        </p>
        {children}
      </div>
    </div>
  );
}

export function LoanDates({ loan }: { loan: LoanRowData }) {
  return (
    <span className="text-ink text-sm">
      <Period start={loan.startDate} end={loan.endDate} />
    </span>
  );
}

export function LoanStatusChip({ loan }: { loan: LoanRowData }) {
  const chip = loanChip(loan);
  return <Chip tone={chip.tone}>{chip.label}</Chip>;
}

/**
 * What the automations did for this loan, newest first, worded for whoever
 * is looking (`viewer`; admins leave it out).
 */
export function ActivityList({
  items,
  viewer,
}: {
  items: ActivityItem[];
  viewer?: ActivityViewer;
}) {
  if (items.length === 0) {
    return <span className="text-sm">Nothing yet</span>;
  }
  return (
    <ul className="space-y-1" aria-label="Automation activity">
      {items.map((item) => {
        const label = activityLabel(item, viewer);
        return (
          <li
            key={`${item.kind}-${item.occurredAt}`}
            className="flex flex-wrap items-baseline gap-x-2 text-sm"
          >
            <span
              className={cx(
                label.isProblem ? 'text-error font-medium' : 'text-ink-2',
              )}
            >
              {label.text}
            </span>
            <time
              dateTime={new Date(item.occurredAt).toISOString()}
              className="text-muted text-xs"
            >
              {timeAgo(item.occurredAt)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
