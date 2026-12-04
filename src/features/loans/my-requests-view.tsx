'use client';

import { api } from '@convex/_generated/api';
import type { DeclineReason } from '@convex/lib/domain';
import { useMutation, useQuery } from 'convex/react';
import Link from 'next/link';

import {
  Button,
  EmptyState,
  PageHeader,
  SkeletonRows,
} from '@/components/ui/primitives';
import { usePerform } from '@/lib/use-perform';

import {
  ActivityList,
  LoanDates,
  LoanStatusChip,
  LoanToolCell,
} from './loan-card';

const DECLINE_REASON: Record<DeclineReason, string> = {
  owner_declined: 'The owner declined.',
  conflict: 'Someone else got overlapping dates.',
  listing_removed: 'The listing was taken down.',
};

export function MyRequestsView() {
  const loans = useQuery(api.loans.listMine);
  const cancel = useMutation(api.loans.cancel);
  const { perform, isPending } = usePerform();

  return (
    <>
      <PageHeader
        title="My requests"
        description="The tools you’ve asked to borrow, newest first, with what we’ve sent about each."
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
        <div className="sheet overflow-x-clip">
          <table className="ruled-table">
            <caption className="visually-hidden">My requests</caption>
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
                      person={{ label: 'from', ...loan.lender }}
                    >
                      {loan.phase === 'overdue' ? (
                        <p className="text-ink mt-1 text-sm font-medium">
                          Please return it and ask {loan.lender.displayName} to
                          mark it returned.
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
                    <ActivityList
                      items={loan.activity}
                      viewer={{
                        as: 'borrower',
                        other: loan.lender.displayName,
                      }}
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
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
