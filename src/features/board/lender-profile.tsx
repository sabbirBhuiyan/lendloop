'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { CATEGORY_LABELS } from '@convex/lib/domain';
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { BadgeCheck } from 'lucide-react';

import { ToolCover } from '@/components/tool-photo';
import { Dialog } from '@/components/ui/dialog';
import { Button, Chip, SkeletonRows } from '@/components/ui/primitives';

type Profile = NonNullable<FunctionReturnType<typeof api.people.lenderProfile>>;

const ANSWERS: Record<NonNullable<Profile['answers']>, string> = {
  hour: 'Usually within an hour',
  few_hours: 'Usually within a few hours',
  day: 'Usually within a day',
};

const monthYear = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
});

/** A lender's profile, looked up by one of their tools. */
export function LenderProfile({
  toolId,
  name,
  onClose,
  onOpenTool,
}: {
  toolId: Id<'tools'> | null;
  /** Shown as the title while the profile loads. */
  name: string;
  onClose: () => void;
  onOpenTool: (toolId: Id<'tools'>) => void;
}) {
  return (
    <Dialog isOpen={toolId !== null} onClose={onClose} title={name}>
      {toolId ? (
        <ProfileBody
          toolId={toolId}
          onClose={onClose}
          onOpenTool={onOpenTool}
        />
      ) : null}
    </Dialog>
  );
}

function ProfileBody({
  toolId,
  onClose,
  onOpenTool,
}: {
  toolId: Id<'tools'>;
  onClose: () => void;
  onOpenTool: (toolId: Id<'tools'>) => void;
}) {
  const profile = useQuery(api.people.lenderProfile, { toolId });
  if (profile === undefined) return <SkeletonRows rows={3} />;
  if (profile === null) {
    return (
      <>
        <p>This listing has been taken down, so its lender isn’t shown.</p>
        <div className="dialog-actions">
          <Button variant="quiet" onClick={onClose}>
            Close
          </Button>
        </div>
      </>
    );
  }
  return (
    <>
      <p className="mb-5">
        {profile.isYou ? 'You have' : `${profile.displayName} has`} been on
        LendLoop since {monthYear.format(profile.memberSince)}.
      </p>

      <dl className="tool-facts">
        {profile.isTrustedLender ? (
          <div className="tool-fact">
            <dt>Badge</dt>
            <dd>
              <span className="text-green inline-flex items-center gap-1.5 font-medium">
                <BadgeCheck className="size-4" aria-hidden />
                Trusted Lender
              </span>
              <span className="block text-sm">Given by a LendLoop admin.</span>
            </dd>
          </div>
        ) : null}
        <div className="tool-fact">
          <dt>Lent</dt>
          <dd className="text-ink">
            {profile.lent === 0
              ? 'Not yet'
              : profile.lent === 1
                ? 'Once'
                : `${profile.lent} times`}
          </dd>
        </div>
        {profile.answers ? (
          <div className="tool-fact">
            <dt>Answers requests</dt>
            <dd className="text-ink">{ANSWERS[profile.answers]}</dd>
          </div>
        ) : null}
      </dl>

      <h3 className="text-title mt-6 mb-2">
        {profile.isYou ? 'What you lend' : `What ${profile.displayName} lends`}
      </h3>
      <ul className="border-rule border-t">
        {profile.listings.map((listing) => (
          <li key={listing._id} className="border-rule border-b">
            <button
              type="button"
              onClick={() => onOpenTool(listing._id)}
              className="hover:bg-paper-2 flex w-full items-center gap-3 px-1 py-2.5 text-left"
            >
              <ToolCover
                name={listing.name}
                category={listing.category}
                photos={listing.cover ? [listing.cover] : []}
              />
              <span className="min-w-0 flex-1">
                <span className="text-ink block truncate font-medium">
                  {listing.name}
                </span>
                <span className="block text-sm">
                  {CATEGORY_LABELS[listing.category]}
                </span>
              </span>
              {listing.isAvailable ? (
                <Chip tone="in">Available</Chip>
              ) : (
                <Chip tone="out">Out</Chip>
              )}
            </button>
          </li>
        ))}
      </ul>

      <p className="text-muted mt-4 text-xs">
        Profiles show a first name and totals only. Who borrowed what, and when,
        stays between the two neighbours.
      </p>

      <div className="dialog-actions">
        <Button variant="quiet" onClick={onClose}>
          Close
        </Button>
      </div>
    </>
  );
}
