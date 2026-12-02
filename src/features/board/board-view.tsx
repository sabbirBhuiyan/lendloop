'use client';

import { api } from '@convex/_generated/api';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  TOOL_CATEGORIES,
  type ToolCategory,
} from '@convex/lib/domain';
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { BadgeCheck, PackageSearch, Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { CategoryIcon } from '@/components/category-icon';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SkeletonList,
  cx,
} from '@/components/ui/primitives';
import { RemoveToolDialog } from '@/features/admin/remove-tool-dialog';
import { RequestDialog } from '@/features/loans/request-dialog';
import { formatDate, formatPeriod } from '@/lib/format';

type BoardTool = FunctionReturnType<typeof api.tools.listBoard>[number];

function parseCategory(value: string | null): ToolCategory | undefined {
  return TOOL_CATEGORIES.find((category) => category === value);
}

export function BoardView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const category = parseCategory(searchParams.get('category'));
  const tools = useQuery(api.tools.listBoard, { category });
  const me = useQuery(api.users.me);
  const [requesting, setRequesting] = useState<BoardTool | null>(null);
  const [removing, setRemoving] = useState<BoardTool | null>(null);

  const setCategory = (next: ToolCategory | undefined) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set('category', next);
    else params.delete('category');
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  };

  return (
    <>
      <PageHeader
        title="Tool board"
        description="Everything your neighbours are lending. Request a tool for the dates you need."
        action={
          <Link
            href="/listings?new=1"
            className="bg-brand-600 hover:bg-brand-700 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-4 text-sm font-medium text-white shadow-sm"
          >
            <Plus className="size-4" aria-hidden /> List a tool
          </Link>
        }
      />

      <div
        role="group"
        aria-label="Filter by category"
        className="mb-6 flex flex-wrap gap-2"
      >
        <FilterChip isActive={!category} onClick={() => setCategory(undefined)}>
          All
        </FilterChip>
        {TOOL_CATEGORIES.map((value) => (
          <FilterChip
            key={value}
            isActive={category === value}
            onClick={() => setCategory(value)}
          >
            {CATEGORY_LABELS[value]}
          </FilterChip>
        ))}
      </div>

      {tools === undefined ? (
        <SkeletonList rows={4} />
      ) : tools.length === 0 ? (
        <EmptyState
          icon={<PackageSearch className="size-8" />}
          title="No tools here yet"
        >
          {category ? 'Try another category, or ' : ''}
          <Link
            href="/listings?new=1"
            className="text-brand-700 font-medium underline"
          >
            list something you own
          </Link>
          .
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <li key={tool._id}>
              <ToolCard
                tool={tool}
                isAdmin={me?.role === 'admin'}
                onRequest={() => setRequesting(tool)}
                onRemove={() => setRemoving(tool)}
              />
            </li>
          ))}
        </ul>
      )}

      <RequestDialog tool={requesting} onClose={() => setRequesting(null)} />
      <RemoveToolDialog
        tool={removing ? { _id: removing._id, name: removing.name } : null}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

function FilterChip({
  isActive,
  onClick,
  children,
}: {
  isActive: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className={cx(
        'min-h-9 rounded-full px-3.5 text-sm font-medium ring-1 transition-colors ring-inset',
        isActive
          ? 'bg-stone-900 text-white ring-stone-900'
          : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-100',
      )}
    >
      {children}
    </button>
  );
}

function AvailabilityBadge({
  availability,
}: {
  availability: BoardTool['availability'];
}) {
  if (availability.state === 'on_loan') {
    return availability.isOverdue ? (
      <Badge tone="red">Overdue since {formatDate(availability.until)}</Badge>
    ) : (
      <Badge tone="amber">On loan until {formatDate(availability.until)}</Badge>
    );
  }
  return <Badge tone="green">Available</Badge>;
}

function ToolCard({
  tool,
  isAdmin,
  onRequest,
  onRemove,
}: {
  tool: BoardTool;
  isAdmin: boolean;
  onRequest: () => void;
  onRemove: () => void;
}) {
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start gap-3">
        <CategoryIcon category={tool.category} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-stone-900">{tool.name}</h2>
          <p className="text-xs text-stone-500">
            {CATEGORY_LABELS[tool.category]} ·{' '}
            {CONDITION_LABELS[tool.condition]}
          </p>
        </div>
        <AvailabilityBadge availability={tool.availability} />
      </div>

      {tool.description ? (
        <p className="mt-3 line-clamp-3 text-sm whitespace-pre-line text-stone-600">
          {tool.description}
        </p>
      ) : null}

      {tool.bookedPeriods.length > 0 ? (
        <p className="mt-3 text-xs text-stone-500">
          Booked:{' '}
          {tool.bookedPeriods
            .map((period) => formatPeriod(period.start, period.end))
            .join(', ')}
        </p>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <p className="flex items-center gap-1.5 text-sm text-stone-700">
          {tool.isMine ? 'You' : tool.owner.displayName}
          {tool.owner.isTrustedLender ? (
            <BadgeCheck
              className="text-brand-600 size-4"
              aria-label="Trusted lender"
            />
          ) : null}
        </p>
        <div className="flex gap-2">
          {isAdmin && !tool.isMine ? (
            <Button size="sm" variant="danger" onClick={onRemove}>
              Remove
            </Button>
          ) : null}
          {tool.isMine ? (
            <Link
              href="/listings"
              className="inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-medium text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50"
            >
              Manage
            </Link>
          ) : tool.myPendingRequest ? (
            <Badge tone="blue">
              Requested{' '}
              {formatPeriod(
                tool.myPendingRequest.startDate,
                tool.myPendingRequest.endDate,
              )}
            </Badge>
          ) : (
            <Button size="sm" onClick={onRequest}>
              Request
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
