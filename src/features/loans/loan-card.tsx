'use client';

import type { LoanStatus, ToolCategory } from '@convex/lib/domain';
import { CATEGORY_LABELS } from '@convex/lib/domain';
import { BadgeCheck, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

import { ToolCover, type ToolPhoto } from '@/components/tool-photo';
import { Chip, cx } from '@/components/ui/primitives';
import { Period } from '@/features/shared/period';
import {
  activityLabel,
  loanChip,
  loanTimeline,
  timeAgo,
  type ActivityItem,
  type ActivityViewer,
  type TimelineEntry,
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
  onPerson,
  children,
}: {
  loan: LoanRowData;
  person: { label: string; displayName: string; isTrustedLender: boolean };
  /** Opens the person's profile; only lenders have one. */
  onPerson?: () => void;
  children?: ReactNode;
}) {
  const name = (
    <>
      {person.displayName}
      {person.isTrustedLender ? (
        <BadgeCheck
          className="text-green size-3.5"
          aria-label="Trusted lender"
        />
      ) : null}
    </>
  );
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
          {onPerson && loan.tool?.isListed ? (
            <button
              type="button"
              onClick={onPerson}
              aria-label={`${person.displayName}’s profile`}
              className="text-ink inline-flex items-center gap-1 rounded-[2px] font-medium decoration-1 underline-offset-4 hover:underline"
            >
              {name}
            </button>
          ) : (
            <span className="text-ink inline-flex items-center gap-1 font-medium">
              {name}
            </span>
          )}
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

/** The latest update, with every earlier step and email one click away. */
export function LoanUpdates({
  loan,
  viewer,
}: {
  loan: Parameters<typeof loanTimeline>[0];
  viewer: ActivityViewer;
}) {
  const [latest, ...earlier] = loanTimeline(loan, viewer);
  if (!latest) return null;
  return (
    <div className="text-sm">
      <TimelineLine entry={latest} />
      {earlier.length > 0 ? (
        <details className="group mt-1">
          <summary className="text-ink-2 hover:text-ink inline-flex list-none items-center gap-1 underline decoration-1 underline-offset-2 [&::-webkit-details-marker]:hidden">
            {earlier.length === 1
              ? '1 earlier update'
              : `${earlier.length} earlier updates`}
            <ChevronDown
              className="size-3.5 transition-transform duration-[var(--dur-micro)] group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <ol className="border-rule mt-2 space-y-1.5 border-l pl-3">
            {earlier.map((entry) => (
              <li key={entry.key}>
                <TimelineLine entry={entry} />
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

function TimelineLine({ entry }: { entry: TimelineEntry }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span
        className={entry.isProblem ? 'text-error font-medium' : 'text-ink-2'}
      >
        {entry.text}
      </span>
      <time
        dateTime={new Date(entry.at).toISOString()}
        title={new Date(entry.at).toLocaleString('en-GB')}
        className="text-muted text-xs"
      >
        {timeAgo(entry.at)}
      </time>
    </p>
  );
}

/** One set of column widths, so stacked loan tables line up (desktop). */
export function LoanColumns({ action }: { action: string }) {
  return (
    <colgroup>
      <col className="w-[32%]" />
      <col className="w-[14%]" />
      <col className="w-[17%]" />
      <col />
      <col className={action} />
    </colgroup>
  );
}
