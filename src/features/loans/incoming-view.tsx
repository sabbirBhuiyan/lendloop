'use client';

import { api } from '@convex/_generated/api';
import { useMutation, useQuery } from 'convex/react';
import { Check, Inbox, PackageCheck, X } from 'lucide-react';

import {
  Button,
  EmptyState,
  PageHeader,
  SkeletonList,
} from '@/components/ui/primitives';
import { usePerform } from '@/lib/use-perform';

import { LoanCard } from './loan-card';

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
        description="Requests to borrow your tools. Approving one automatically declines overlapping requests."
      />
      {loans === undefined ? (
        <SkeletonList />
      ) : loans.length === 0 ? (
        <EmptyState icon={<Inbox className="size-8" />} title="No requests yet">
          When a neighbour asks to borrow one of your tools, it shows up here
          and we email you.
        </EmptyState>
      ) : (
        <div className="space-y-8">
          {pending.length > 0 ? (
            <section aria-labelledby="awaiting-heading">
              <h2
                id="awaiting-heading"
                className="mb-3 text-sm font-semibold tracking-wide text-stone-500 uppercase"
              >
                Awaiting your decision ({pending.length})
              </h2>
              <ul className="space-y-3">
                {pending.map((loan) => (
                  <li key={loan._id}>
                    <LoanCard
                      loan={loan}
                      counterpart={{ label: 'by', ...loan.borrower }}
                      detail={
                        loan.note ? (
                          <blockquote className="rounded-lg bg-stone-50 px-3 py-2 whitespace-pre-line text-stone-700 ring-1 ring-stone-200">
                            “{loan.note}”
                          </blockquote>
                        ) : null
                      }
                      actions={
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isBusy}
                            isPending={isPending(`decline-${loan._id}`)}
                            onClick={() =>
                              perform(
                                `decline-${loan._id}`,
                                () => decline({ loanId: loan._id }),
                                'Request declined.',
                              )
                            }
                          >
                            <X className="size-4" aria-hidden /> Decline
                          </Button>
                          <Button
                            size="sm"
                            disabled={isBusy}
                            isPending={isPending(`approve-${loan._id}`)}
                            onClick={() =>
                              perform(
                                `approve-${loan._id}`,
                                () => approve({ loanId: loan._id }),
                                'Approved! The borrower has been notified.',
                              )
                            }
                          >
                            <Check className="size-4" aria-hidden /> Approve
                          </Button>
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {others.length > 0 ? (
            <section aria-labelledby="history-heading">
              <h2
                id="history-heading"
                className="mb-3 text-sm font-semibold tracking-wide text-stone-500 uppercase"
              >
                Loans & history
              </h2>
              <ul className="space-y-3">
                {others.map((loan) => (
                  <li key={loan._id}>
                    <LoanCard
                      loan={loan}
                      counterpart={{ label: 'by', ...loan.borrower }}
                      actions={
                        loan.status === 'approved' &&
                        loan.phase !== 'upcoming' ? (
                          <Button
                            size="sm"
                            isPending={isPending(`return-${loan._id}`)}
                            onClick={() =>
                              perform(
                                `return-${loan._id}`,
                                () => markReturned({ loanId: loan._id }),
                                'Marked as returned. Thanks for lending!',
                              )
                            }
                          >
                            <PackageCheck className="size-4" aria-hidden /> Mark
                            returned
                          </Button>
                        ) : loan.status === 'approved' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            isPending={isPending(`return-${loan._id}`)}
                            onClick={() =>
                              perform(
                                `return-${loan._id}`,
                                () => markReturned({ loanId: loan._id }),
                                'Loan closed.',
                              )
                            }
                          >
                            Close early
                          </Button>
                        ) : null
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
