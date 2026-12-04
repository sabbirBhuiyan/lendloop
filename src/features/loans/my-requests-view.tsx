'use client';

import { api } from '@convex/_generated/api';
import type { DeclineReason } from '@convex/lib/domain';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import {
  Button,
  EmptyState,
  PageHeader,
  SectionHeading,
  SkeletonRows,
  cx,
} from '@/components/ui/primitives';
import { dueLine } from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

import {
  LoanColumns,
  LoanDates,
  LoanStatusChip,
  LoanToolCell,
  LoanUpdates,
} from './loan-card';

type MyLoan = FunctionReturnType<typeof api.loans.listMine>[number];

// Loads when a lender's name is first clicked.
const LenderProfile = dynamic(
  () =>
    import('@/features/board/lender-profile').then(
      (module) => module.LenderProfile,
    ),
  { ssr: false },
);

const DECLINE_REASON: Record<DeclineReason, string> = {
  owner_declined: 'The owner declined.',
  conflict: 'Someone else got overlapping dates.',
  listing_removed: 'The listing was taken down.',
};

const HINTS: Record<string, string> = {
  out: 'Please bring each one back by its due date.',
  upcoming: 'Approved and booked for you.',
  waiting: 'The lender has been emailed. You can withdraw until they answer.',
};

/** History shows this many until asked for more. */
const HISTORY_SHOWN = 10;

export function MyRequestsView() {
  const loans = useQuery(api.loans.listMine);
  const today = useQuery(api.clock.today);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [profileOf, setProfileOf] = useState<MyLoan | null>(null);
  const [isProfileWanted, setIsProfileWanted] = useState(false);
  const router = useRouter();
  const openProfile = (loan: MyLoan) => {
    setIsProfileWanted(true);
    setProfileOf(loan);
  };

  const out = (loans ?? [])
    .filter((loan) => loan.phase === 'active' || loan.phase === 'overdue')
    .sort((a, b) => a.endDate.localeCompare(b.endDate));
  const upcoming = (loans ?? [])
    .filter((loan) => loan.phase === 'upcoming')
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const waiting = (loans ?? []).filter((loan) => loan.phase === 'pending');
  const history = (loans ?? []).filter((loan) => loan.phase === 'closed');
  const shownHistory = isHistoryOpen
    ? history
    : history.slice(0, HISTORY_SHOWN);

  return (
    <>
      <PageHeader
        title="My requests"
        description="The tools you’ve asked to borrow, what’s due back when, and every update we’ve sent."
      />
      {loans === undefined ? (
        <SkeletonRows />
      ) : loans.length === 0 ? (
        <EmptyState
          title="No requests yet"
          action={
            <Link href="/board" className="btn btn-sm whitespace-nowrap">
              Browse the board
            </Link>
          }
        >
          Find something on the board and request it for the days you need.
        </EmptyState>
      ) : (
        <div className="space-y-12">
          <Group
            id="out"
            title="Out with you"
            loans={out}
            today={today}
            onLender={openProfile}
          />
          <Group
            id="upcoming"
            title="Coming up"
            loans={upcoming}
            today={today}
            onLender={openProfile}
          />
          <Group
            id="waiting"
            title="Waiting for an answer"
            loans={waiting}
            today={today}
            onLender={openProfile}
          />
          <Group
            id="history"
            title="History"
            loans={shownHistory}
            today={today}
            onLender={openProfile}
          >
            {history.length > HISTORY_SHOWN ? (
              <Button
                variant="quiet"
                className="mt-3"
                onClick={() => setIsHistoryOpen((isOpen) => !isOpen)}
              >
                {isHistoryOpen
                  ? 'Show fewer'
                  : `Show ${history.length - HISTORY_SHOWN} older`}
              </Button>
            ) : null}
          </Group>
        </div>
      )}
      {isProfileWanted ? (
        <LenderProfile
          toolId={profileOf?.toolId ?? null}
          name={profileOf?.lender.displayName ?? ''}
          onClose={() => setProfileOf(null)}
          onOpenTool={(toolId) => router.push(`/board?tool=${toolId}`)}
        />
      ) : null}
    </>
  );
}

function Group({
  id,
  title,
  loans,
  today,
  onLender,
  children,
}: {
  id: string;
  title: string;
  loans: MyLoan[];
  today: string | undefined;
  onLender: (loan: MyLoan) => void;
  children?: React.ReactNode;
}) {
  if (loans.length === 0) return null;
  return (
    <section aria-labelledby={`${id}-heading`}>
      <SectionHeading
        id={`${id}-heading`}
        title={title}
        count={id === 'history' ? undefined : loans.length}
        hint={HINTS[id]}
      />
      <RequestTable
        loans={loans}
        caption={title}
        today={today}
        onLender={onLender}
      />
      {children}
    </section>
  );
}

function RequestTable({
  loans,
  caption,
  today,
  onLender,
}: {
  loans: MyLoan[];
  caption: string;
  today: string | undefined;
  onLender: (loan: MyLoan) => void;
}) {
  const cancel = useMutation(api.loans.cancel);
  const { perform, isPending } = usePerform();
  return (
    <div className="sheet overflow-x-clip">
      <table className="ruled-table md:table-fixed">
        <caption className="visually-hidden">{caption}</caption>
        <LoanColumns action="w-36" />
        <thead>
          <tr>
            <th scope="col">Tool</th>
            <th scope="col">Dates</th>
            <th scope="col">Status</th>
            <th scope="col">Updates</th>
            <th scope="col">
              <span className="visually-hidden">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {loans.map((loan) => {
            const due = today ? dueLine(loan, today) : null;
            return (
              <tr key={loan._id}>
                <td>
                  <LoanToolCell
                    loan={loan}
                    person={{ label: 'from', ...loan.lender }}
                    onPerson={() => onLender(loan)}
                  >
                    {due ? (
                      <p
                        className={cx(
                          'mt-1 text-sm',
                          loan.phase === 'overdue'
                            ? 'text-ink font-medium'
                            : 'text-ink-2',
                        )}
                      >
                        {due}
                        {loan.phase === 'overdue'
                          ? `. Please return it and ask ${loan.lender.displayName} to mark it returned.`
                          : null}
                      </p>
                    ) : null}
                  </LoanToolCell>
                </td>
                <td data-label="Dates">
                  <LoanDates loan={loan} />
                </td>
                <td data-label="Status">
                  <LoanStatusChip loan={loan} />
                  {loan.status === 'declined' && loan.declineReason ? (
                    <p className="mt-1 text-sm">
                      {DECLINE_REASON[loan.declineReason]}
                    </p>
                  ) : null}
                </td>
                <td data-label="Updates" data-wide>
                  <LoanUpdates
                    loan={loan}
                    viewer={{ as: 'borrower', other: loan.lender.displayName }}
                  />
                </td>
                <td className="text-right max-md:text-left">
                  {loan.status === 'requested' ? (
                    <Button
                      isPending={isPending(loan._id)}
                      onClick={() =>
                        perform(loan._id, () => cancel({ loanId: loan._id }))
                      }
                    >
                      Withdraw
                    </Button>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
