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
import { BadgeCheck, Plus } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import {
  PillMarker,
  PillTab,
  usePillMarker,
} from '@/components/ui/pill-marker';
import { ScrollRow } from '@/components/ui/scroll-row';
import { SearchField } from '@/components/ui/search-field';
import {
  Button,
  Chip,
  EmptyState,
  PageHeader,
  SkeletonRows,
  cx,
} from '@/components/ui/primitives';
import { Dialog } from '@/components/ui/dialog';
import { RemoveToolDialog } from '@/features/admin/remove-tool-dialog';
import { RequestDialog } from '@/features/loans/request-dialog';
import { CategoryGlyph } from '@/components/category-icon';
import {
  GALLERY_SIZES,
  preloadPhoto,
  ToolCover,
} from '@/components/tool-photo';
import { Period } from '@/features/shared/period';
import { formatDate } from '@/lib/format';

// The tool panel (and its photo gallery) loads when it's first reached for,
// not with the board.
const ToolDetails = dynamic(
  () => import('./tool-details').then((module) => module.ToolDetails),
  { ssr: false },
);
const LenderProfile = dynamic(
  () => import('./lender-profile').then((module) => module.LenderProfile),
  { ssr: false },
);

type BoardTool = FunctionReturnType<typeof api.tools.listBoard>[number];

/** How long typing pauses before the board searches. */
const SEARCH_PAUSE_MS = 250;

/** The value once it has stopped changing for `ms`. */
function useSettled(value: string, ms: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

function parseCategory(value: string | null): ToolCategory | undefined {
  return TOOL_CATEGORIES.find((category) => category === value);
}

export function BoardView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const category = parseCategory(searchParams.get('category'));
  // The search runs in Convex (see tools.listBoard) once typing pauses.
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const settled = useSettled(query.trim(), SEARCH_PAUSE_MS);
  // Clearing the field shows the whole board at once.
  const search = query.trim() ? settled : '';
  const loaded = useQuery(api.tools.listBoard, {
    category,
    search: search || undefined,
  });
  // While another category loads, keep the last rows on screen (dimmed)
  // rather than dropping to a skeleton; rows the two share stay put.
  const [lastLoaded, setLastLoaded] = useState(loaded);
  if (loaded !== undefined && loaded !== lastLoaded) setLastLoaded(loaded);
  const tools = loaded ?? lastLoaded;
  const isSwitching =
    (loaded === undefined && lastLoaded !== undefined) ||
    query.trim() !== search;
  const me = useQuery(api.users.me);
  const categoryCounts = useQuery(api.tools.categoryCounts);
  // Hidden while searching: they count the whole board, not the results.
  const badge = (category?: ToolCategory) => {
    if (!categoryCounts || search) return null;
    const { counts, cap } = categoryCounts;
    const shown = category
      ? counts.filter((entry) => entry.category === category)
      : counts;
    const total = shown.reduce(
      (sum, entry) => sum + Math.min(entry.count, cap),
      0,
    );
    const isCapped = shown.some((entry) => entry.count > cap);
    return (
      <span className="pill-count">
        {total}
        {isCapped ? '+' : null}
      </span>
    );
  };
  const tabsRef = usePillMarker<HTMLDivElement>(category ?? 'all');
  const [requesting, setRequesting] = useState<BoardTool | null>(null);
  const [removing, setRemoving] = useState<BoardTool | null>(null);
  // The open tool lives in the URL (?tool=<id>), so a link to it opens it.
  const viewingId = searchParams.get('tool');
  const listed = viewingId
    ? tools?.find((tool) => tool._id === viewingId)
    : undefined;
  // A shared link can name a tool the board didn't load (search, category,
  // or past the first 200): fetch that one.
  const linked = useQuery(
    api.tools.getBoardTool,
    viewingId && tools && !listed && !isSwitching
      ? { toolId: viewingId }
      : 'skip',
  );
  const viewing = listed ?? linked ?? null;
  const isLinkGone =
    viewingId !== null && !listed && !isSwitching && linked === null;
  // Mounted (and so downloaded) from the first sign someone wants a tool.
  const [isDetailsWanted, setIsDetailsWanted] = useState(viewingId !== null);
  // A lender's profile, picked by one of their tools (see people.ts).
  const [profileOf, setProfileOf] = useState<BoardTool | null>(null);
  const [isProfileWanted, setIsProfileWanted] = useState(false);

  // History API, not the router: opening a tool or searching needs no
  // server round trip.
  const setParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(window.location.search);
    if (value) params.set(key, value);
    else params.delete(key);
    const next = params.toString();
    window.history.replaceState(
      null,
      '',
      next ? `${pathname}?${next}` : pathname,
    );
  };
  const setViewingId = (id: string | null) => setParam('tool', id);
  useEffect(() => {
    if ((searchParams.get('q') ?? '') !== search) setParam('q', search || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on a new search
  }, [search]);

  const setCategory = (next: ToolCategory | undefined) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set('category', next);
    else params.delete('category');
    const href = params.toString();
    router.replace(href ? `${pathname}?${href}` : pathname, { scroll: false });
  };

  // Drops the category and search if they hide the tool.
  const openTool = (toolId: string) => {
    setProfileOf(null);
    setIsDetailsWanted(true);
    if (tools?.some((tool) => tool._id === toolId)) {
      setViewingId(toolId);
      return;
    }
    setQuery('');
    const params = new URLSearchParams(searchParams);
    params.delete('category');
    params.delete('q');
    params.set('tool', toolId);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <>
      <PageHeader
        title="Tool board"
        description="Everything your neighbours are lending. Request a tool for the days you need it."
        action={
          <Link
            href="/listings?new=1"
            className="btn btn-primary btn-sm whitespace-nowrap"
          >
            <Plus className="size-4" aria-hidden /> List a tool
          </Link>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-center">
        <SearchField
          id="board-find"
          label="Find a thing"
          placeholder="Drill, ladder, tent"
          value={query}
          onChange={setQuery}
        />
        <ScrollRow rowRef={tabsRef} activeKey={category ?? 'all'}>
          <div
            ref={tabsRef}
            role="group"
            aria-label="Filter by category"
            className="scroll-row relative -mx-1 flex gap-1 overflow-x-auto px-1 py-1"
          >
            <PillMarker />
            <PillTab
              isActive={!category}
              onClick={() => setCategory(undefined)}
            >
              All
              {badge()}
            </PillTab>
            {TOOL_CATEGORIES.map((value) => (
              <PillTab
                key={value}
                isActive={category === value}
                onClick={() => setCategory(value)}
              >
                <CategoryGlyph category={value} />
                {CATEGORY_LABELS[value]}
                {badge(value)}
              </PillTab>
            ))}
          </div>
        </ScrollRow>
      </div>

      {tools === undefined ? (
        <SkeletonRows rows={5} />
      ) : tools.length === 0 ? (
        <EmptyState
          title={
            search ? `Nothing matches “${search}”` : 'Nothing on this shelf yet'
          }
          action={
            <Link
              href="/listings?new=1"
              className="btn btn-sm whitespace-nowrap"
            >
              List something you own
            </Link>
          }
        >
          {search || category
            ? 'Try another word or category, or lend something of your own.'
            : 'When a neighbour lists a tool, it appears here.'}
        </EmptyState>
      ) : (
        <div
          aria-busy={isSwitching || undefined}
          className={cx(
            'sheet overflow-x-clip transition-opacity duration-[var(--dur-short)]',
            isSwitching && 'opacity-60',
          )}
        >
          <table className="ruled-table">
            <caption className="visually-hidden">
              Tools on the board
              {category ? `, ${CATEGORY_LABELS[category]}` : ''}
            </caption>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Lender</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="visually-hidden">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tools.map((tool) => (
                <ToolRow
                  key={tool._id}
                  tool={tool}
                  isAdmin={me?.role === 'admin'}
                  onRequest={() => setRequesting(tool)}
                  onRemove={() => setRemoving(tool)}
                  onLender={() => {
                    setIsProfileWanted(true);
                    setProfileOf(tool);
                  }}
                  onView={() => {
                    setIsDetailsWanted(true);
                    setViewingId(tool._id);
                  }}
                  onViewIntent={() => {
                    setIsDetailsWanted(true);
                    preloadPhoto(tool.photos[0], GALLERY_SIZES);
                  }}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        isOpen={isLinkGone}
        onClose={() => setViewingId(null)}
        title="Tool not found"
        description="The lender may have taken it down, or the link was cut short."
      >
        <div className="dialog-actions">
          <Button variant="primary" onClick={() => setViewingId(null)}>
            See the board
          </Button>
        </div>
      </Dialog>
      {isDetailsWanted ? (
        <ToolDetails
          tool={viewing}
          onClose={() => setViewingId(null)}
          onRequest={() => {
            setViewingId(null);
            setRequesting(viewing);
          }}
          onLender={() => {
            setViewingId(null);
            setIsProfileWanted(true);
            setProfileOf(viewing);
          }}
        />
      ) : null}
      {isProfileWanted ? (
        <LenderProfile
          toolId={profileOf?._id ?? null}
          name={
            profileOf
              ? profileOf.isMine
                ? 'Your profile'
                : profileOf.owner.displayName
              : 'Lender'
          }
          onClose={() => setProfileOf(null)}
          onOpenTool={openTool}
        />
      ) : null}
      <RequestDialog tool={requesting} onClose={() => setRequesting(null)} />
      <RemoveToolDialog
        tool={removing ? { _id: removing._id, name: removing.name } : null}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

function StatusCell({ tool }: { tool: BoardTool }) {
  const { availability } = tool;
  // Booked periods are sorted and still running or ahead (a late loan is
  // held through today); while the tool is out, the first is the current one.
  const next =
    availability.state === 'on_loan'
      ? tool.bookedPeriods[1]
      : tool.bookedPeriods[0];
  return (
    <div className="flex flex-col items-start gap-1.5">
      {availability.state === 'on_loan' ? (
        availability.isOverdue ? (
          <>
            {/* Late back: the owner's to chase, everyone else just waits. */}
            <Chip tone={tool.isMine ? 'due' : 'out'}>Not back yet</Chip>
            <span className="text-xs">
              Was due{' '}
              <span className="num">{formatDate(availability.until)}</span>
            </span>
          </>
        ) : (
          <Chip tone="out">Out until {formatDate(availability.until)}</Chip>
        )
      ) : (
        <Chip tone="in">Available</Chip>
      )}
      {next ? (
        <span className="text-xs">
          Booked <Period start={next.start} end={next.end} />
        </span>
      ) : null}
    </div>
  );
}

function ToolRow({
  tool,
  isAdmin,
  onRequest,
  onRemove,
  onLender,
  onView,
  onViewIntent,
}: {
  tool: BoardTool;
  isAdmin: boolean;
  onRequest: () => void;
  onRemove: () => void;
  onLender: () => void;
  onView: () => void;
  onViewIntent: () => void;
}) {
  return (
    <tr>
      <td>
        <div className="flex items-start gap-3">
          <ToolCover
            name={tool.name}
            category={tool.category}
            photos={tool.photos}
            onOpen={onView}
            onIntent={onViewIntent}
          />
          <div className="min-w-0">
            <p>
              <button
                type="button"
                onClick={onView}
                onPointerEnter={onViewIntent}
                onFocus={onViewIntent}
                className="text-ink rounded-[2px] text-left font-medium decoration-1 underline-offset-4 hover:underline"
              >
                {tool.name}
              </button>
            </p>
            <p className="text-sm">
              {CATEGORY_LABELS[tool.category]},{' '}
              {CONDITION_LABELS[tool.condition].toLowerCase()}
            </p>
            {tool.description ? (
              <p className="mt-1 line-clamp-2 max-w-[60ch] text-sm whitespace-pre-line">
                {tool.description}
              </p>
            ) : null}
          </div>
        </div>
      </td>
      <td data-label="Lender" className="whitespace-nowrap">
        <span className="text-ink inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={onLender}
            className="rounded-[2px] decoration-1 underline-offset-4 hover:underline"
            aria-label={
              tool.isMine
                ? 'Your profile'
                : `${tool.owner.displayName}’s profile`
            }
          >
            {tool.isMine ? 'You' : tool.owner.displayName}
          </button>
          {tool.owner.isTrustedLender ? (
            <BadgeCheck
              className="text-green size-4"
              aria-label="Trusted Lender"
            />
          ) : null}
        </span>
      </td>
      <td data-label="Status">
        <StatusCell tool={tool} />
      </td>
      <td className="text-right max-md:text-left">
        <div className="inline-flex flex-wrap justify-end gap-2">
          {isAdmin && !tool.isMine ? (
            <Button variant="quiet" onClick={onRemove}>
              Remove
            </Button>
          ) : null}
          {tool.isMine ? (
            <Link
              href={`/listings?edit=${tool._id}`}
              className="btn btn-sm whitespace-nowrap"
            >
              Manage
            </Link>
          ) : tool.myPendingRequest ? (
            <Chip className="pop-in">
              Requested{' '}
              <Period
                start={tool.myPendingRequest.startDate}
                end={tool.myPendingRequest.endDate}
              />
            </Chip>
          ) : (
            <Button onClick={onRequest}>Request</Button>
          )}
        </div>
      </td>
    </tr>
  );
}
