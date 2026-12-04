'use client';

import { api } from '@convex/_generated/api';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Check, PackageCheck, X } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';

import {
  Button,
  EmptyState,
  PageHeader,
  SectionHeading,
  SkeletonRows,
  cx,
} from '@/components/ui/primitives';
import { borrowerRecordLine, dueLine } from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

import {
  LoanColumns,
  LoanDates,
  LoanStatusChip,
  LoanToolCell,
  LoanUpdates,
} from './loan-card';

type IncomingLoan = FunctionReturnType<typeof api.loans.listIncoming>[number];

/** History shows this many until asked for more. */
const HISTORY_SHOWN = 10;

export function IncomingView() {
  const loans = useQuery(api.loans.listIncoming);
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);
  const { perform, isPending, isBusy } = usePerform();
  const today = useQuery(api.clock.today);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const all = loans ?? [];
  const pending = all.filter((loan) => loan.phase === 'pending');
  const out = all
    .filter((loan) => loan.phase === 'active' || loan.phase === 'overdue')
    .sort((a, b) => a.endDate.localeCompare(b.endDate));
  const upcoming = all
    .filter((loan) => loan.phase === 'upcoming')
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const history = all.filter((loan) => loan.phase === 'closed');

  const returnButton = (loan: IncomingLoan) => (
    <Button
      isPending={isPending(`return-${loan._id}`)}
      onClick={() =>
        perform(`return-${loan._id}`, () => markReturned({ loanId: loan._id }))
      }
    >
      <PackageCheck className="size-4" aria-hidden />
      {loan.phase === 'upcoming' ? 'Close early' : 'Mark returned'}
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Incoming requests"
        description="Requests to borrow your tools, and the loans that came from them."
      />
      {loans === undefined ? (
        <SkeletonRows />
      ) : loans.length === 0 ? (
        <EmptyState
          title="No requests yet"
          action={
            <Link href="/listings" className="btn btn-sm whitespace-nowrap">
              Your listings
            </Link>
          }
        >
          When a neighbour asks to borrow one of your tools, it appears here and
          we email you.
        </EmptyState>
      ) : (
        <div className="space-y-12">
          {pending.length > 0 ? (
            <section aria-labelledby="awaiting-heading">
              <SectionHeading
                id="awaiting-heading"
                title="Waiting for your answer"
                count={pending.length}
                hint="Approving one declines any request for overlapping dates."
              />
              <LoanTable
                loans={pending}
                caption="Requests waiting for your answer"
                today={today}
                renderAction={(loan) => (
                  <div className="inline-flex gap-2">
                    <Button
                      variant="quiet"
                      disabled={isBusy}
                      isPending={isPending(`decline-${loan._id}`)}
                      onClick={() =>
                        perform(`decline-${loan._id}`, () =>
                          decline({ loanId: loan._id }),
                        )
                      }
                    >
                      <X className="size-4" aria-hidden /> Decline
                    </Button>
                    <Button
                      disabled={isBusy}
                      isPending={isPending(`approve-${loan._id}`)}
                      onClick={() =>
                        perform(`approve-${loan._id}`, () =>
                          approve({ loanId: loan._id }),
                        )
                      }
                    >
                      <Check className="size-4" aria-hidden /> Approve
                    </Button>
                  </div>
                )}
              />
            </section>
          ) : null}

          {out.length > 0 ? (
            <section aria-labelledby="out-heading">
              <SectionHeading
                id="out-heading"
                title="Out now"
                count={out.length}
                hint="Mark each one returned once it’s back with you."
              />
              <LoanTable
                loans={out}
                caption="Out now"
                today={today}
                renderAction={returnButton}
              />
            </section>
          ) : null}

          {upcoming.length > 0 ? (
            <section aria-labelledby="upcoming-heading">
              <SectionHeading
                id="upcoming-heading"
                title="Coming up"
                count={upcoming.length}
                hint="Approved. Close one early if plans change."
              />
              <LoanTable
                loans={upcoming}
                caption="Coming up"
                today={today}
                renderAction={returnButton}
              />
            </section>
          ) : null}

          {history.length > 0 ? (
            <section aria-labelledby="history-heading">
              <SectionHeading id="history-heading" title="History" />
              <LoanTable
                loans={
                  isHistoryOpen ? history : history.slice(0, HISTORY_SHOWN)
                }
                caption="History"
                today={today}
                renderAction={() => null}
              />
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
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}

function LoanTable({
  loans,
  caption,
  today,
  renderAction,
}: {
  loans: IncomingLoan[];
  caption: string;
  today: string | undefined;
  renderAction: (loan: IncomingLoan) => ReactNode;
}) {
  return (
    <div className="sheet overflow-x-clip">
      <table className="ruled-table md:table-fixed">
        <caption className="visually-hidden">{caption}</caption>
        <LoanColumns action="w-[17.5rem]" />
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
          {loans.map((loan) => (
            <tr key={loan._id}>
              <td>
                <LoanToolCell
                  loan={loan}
                  person={{ label: 'by', ...loan.borrower }}
                >
                  <DueLine loan={loan} today={today} />
                  {loan.borrowerRecord ? (
                    <p
                      className={cx(
                        'mt-1 text-sm',
                        loan.borrowerRecord.late > 0
                          ? 'text-ink font-medium'
                          : 'text-ink-2',
                      )}
                    >
                      {borrowerRecordLine(loan.borrowerRecord)}
                    </p>
                  ) : null}
                  {loan.note ? (
                    <blockquote className="text-ink-2 border-rule mt-2 max-w-[52ch] border-l-2 pl-3 text-sm whitespace-pre-line">
                      {loan.note}
                    </blockquote>
                  ) : null}
                </LoanToolCell>
              </td>
              <td data-label="Dates">
                <LoanDates loan={loan} />
              </td>
              <td data-label="Status">
                <LoanStatusChip loan={loan} />
              </td>
              <td data-label="Updates" data-wide>
                <LoanUpdates
                  loan={loan}
                  viewer={{ as: 'lender', other: loan.borrower.displayName }}
                />
              </td>
              <td className="text-right max-md:text-left">
                {renderAction(loan)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DueLine({
  loan,
  today,
}: {
  loan: IncomingLoan;
  today: string | undefined;
}) {
  const due = today ? dueLine(loan, today) : null;
  if (!due) return null;
  return (
    <p
      className={cx(
        'mt-1 text-sm',
        loan.phase === 'overdue' ? 'text-ink font-medium' : 'text-ink-2',
      )}
    >
      {due}
    </p>
  );
}
