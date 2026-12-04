'use client';

import { api } from '@convex/_generated/api';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Check, PackageCheck, X } from 'lucide-react';
import Link from 'next/link';

import {
  Button,
  EmptyState,
  PageHeader,
  SectionHeading,
  SkeletonRows,
  cx,
} from '@/components/ui/primitives';
import { borrowerRecordLine } from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

import {
  LoanColumns,
  LoanDates,
  LoanStatusChip,
  LoanToolCell,
  LoanUpdates,
} from './loan-card';

type IncomingLoan = FunctionReturnType<typeof api.loans.listIncoming>[number];

export function IncomingView() {
  const loans = useQuery(api.loans.listIncoming);
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);
  const { perform, isPending, isBusy } = usePerform();

  const pending = loans?.filter((loan) => loan.status === 'requested') ?? [];
  const others = loans?.filter((loan) => loan.status !== 'requested') ?? [];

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

          {others.length > 0 ? (
            <section aria-labelledby="history-heading">
              <SectionHeading id="history-heading" title="Loans and history" />
              <LoanTable
                loans={others}
                caption="Loans and history"
                renderAction={(loan) =>
                  loan.status === 'approved' ? (
                    <Button
                      isPending={isPending(`return-${loan._id}`)}
                      onClick={() =>
                        perform(`return-${loan._id}`, () =>
                          markReturned({ loanId: loan._id }),
                        )
                      }
                    >
                      <PackageCheck className="size-4" aria-hidden />
                      {loan.phase === 'upcoming'
                        ? 'Close early'
                        : 'Mark returned'}
                    </Button>
                  ) : null
                }
              />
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
  renderAction,
}: {
  loans: IncomingLoan[];
  caption: string;
  renderAction: (loan: IncomingLoan) => React.ReactNode;
}) {
  return (
    <div className="sheet overflow-x-clip">
      <table className="ruled-table md:table-fixed">
        <caption className="visually-hidden">{caption}</caption>
        <LoanColumns action="w-60" />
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
