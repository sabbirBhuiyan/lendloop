'use client';

import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  type ToolCategory,
  type ToolCondition,
} from '@convex/lib/domain';
import { BadgeCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PhotoGallery } from '@/components/photo-gallery';
import { ShareButton } from '@/components/share-button';
import type { ToolPhoto } from '@/components/tool-photo';
import { Dialog } from '@/components/ui/dialog';
import { Button, Chip } from '@/components/ui/primitives';
import { Period } from '@/features/shared/period';
import { CONDITION_MEANINGS } from '@/features/tools/condition-scale';
import { formatDate } from '@/lib/format';

export type DetailedTool = {
  _id: string;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  photos: ToolPhoto[];
  owner: { displayName: string; isTrustedLender: boolean };
  isMine: boolean;
  availability:
    | { state: 'available' }
    | { state: 'on_loan'; until: string; isOverdue: boolean };
  bookedPeriods: { start: string; end: string; isLate: boolean }[];
  myPendingRequest: { startDate: string; endDate: string } | null;
};

/**
 * Everything about one listing in one place: its photos, what it's like,
 * who lends it, when it's free, and the way to borrow it. Opened from the
 * tool's name or picture on the board.
 */
export function ToolDetails({
  tool,
  onClose,
  onRequest,
  onLender,
}: {
  tool: DetailedTool | null;
  onClose: () => void;
  onRequest: () => void;
  onLender: () => void;
}) {
  return (
    <Dialog
      isOpen={tool !== null}
      onClose={onClose}
      title={tool?.name ?? 'Tool'}
      description={
        tool
          ? `${CATEGORY_LABELS[tool.category]}, lent by ${tool.isMine ? 'you' : tool.owner.displayName}.`
          : undefined
      }
    >
      {tool ? (
        <Details
          tool={tool}
          onClose={onClose}
          onRequest={onRequest}
          onLender={onLender}
        />
      ) : null}
    </Dialog>
  );
}

function Details({
  tool,
  onClose,
  onRequest,
  onLender,
}: {
  tool: DetailedTool;
  onClose: () => void;
  onRequest: () => void;
  onLender: () => void;
}) {
  const { availability } = tool;
  // While it's out, the first booking is the loan it's on.
  const upcoming =
    availability.state === 'on_loan'
      ? tool.bookedPeriods.slice(1)
      : tool.bookedPeriods;
  return (
    <>
      {tool.photos.length > 0 ? (
        <div className="mb-6">
          <PhotoGallery key={tool.name} photos={tool.photos} name={tool.name} />
        </div>
      ) : null}

      <dl className="tool-facts">
        <Fact term="Condition">
          <span className="text-ink font-medium">
            {CONDITION_LABELS[tool.condition]}
          </span>
          <span className="block text-sm">
            {CONDITION_MEANINGS[tool.condition]}
          </span>
        </Fact>

        <Fact term="Lender">
          <span className="text-ink inline-flex items-center gap-1.5 font-medium">
            {tool.isMine ? 'You' : tool.owner.displayName}
            {tool.owner.isTrustedLender ? (
              <span className="text-green inline-flex items-center gap-1 text-sm font-normal">
                <BadgeCheck className="size-4" aria-hidden />
                Trusted Lender
              </span>
            ) : null}
          </span>
          <button
            type="button"
            onClick={onLender}
            className="block text-sm underline decoration-1 underline-offset-4"
          >
            {tool.isMine
              ? 'See your profile'
              : `See ${tool.owner.displayName}’s profile`}
          </button>
        </Fact>

        <Fact term="When it’s free">
          {availability.state === 'on_loan' ? (
            availability.isOverdue ? (
              <span className="block">
                <Chip tone={tool.isMine ? 'due' : 'out'}>Not back yet</Chip>{' '}
                <span className="text-sm">
                  It was due back on {formatDate(availability.until)}.
                </span>
              </span>
            ) : (
              <Chip tone="out">Out until {formatDate(availability.until)}</Chip>
            )
          ) : (
            <Chip tone="in">Available</Chip>
          )}
          {upcoming.length > 0 ? (
            <ul className="mt-2 space-y-0.5 text-sm">
              {upcoming.map((period) => (
                <li key={period.start}>
                  Booked <Period start={period.start} end={period.end} />
                </li>
              ))}
            </ul>
          ) : null}
        </Fact>

        {tool.description ? (
          <Fact term="About it">
            <span className="text-ink-2 block whitespace-pre-line">
              {tool.description}
            </span>
          </Fact>
        ) : null}
      </dl>

      <div className="dialog-actions">
        <ShareButton
          title={tool.name}
          path={`/board?tool=${tool._id}`}
          className="sm:mr-auto"
        />
        <Button variant="quiet" onClick={onClose}>
          Close
        </Button>
        {tool.isMine ? (
          <Link
            href={`/listings?edit=${tool._id}`}
            className="btn btn-sm whitespace-nowrap"
          >
            Manage
          </Link>
        ) : tool.myPendingRequest ? (
          <Chip>
            Requested{' '}
            <Period
              start={tool.myPendingRequest.startDate}
              end={tool.myPendingRequest.endDate}
            />
          </Chip>
        ) : (
          <Button variant="primary" onClick={onRequest}>
            Request
          </Button>
        )}
      </div>
    </>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="tool-fact">
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
