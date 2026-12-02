'use client';

import { api } from '@convex/_generated/api';
import type { DeclineReason } from '@convex/lib/domain';
import { useMutation, useQuery } from 'convex/react';
import { Inbox } from 'lucide-react';
import Link from 'next/link';

import {
  Button,
  EmptyState,
  PageHeader,
  SkeletonList,
} from '@/components/ui/primitives';
import { usePerform } from '@/lib/use-perform';

import { LoanCard } from './loan-card';

const DECLINE_REASON: Record<DeclineReason, string> = {
  owner_declined: 'The owner declined this request.',
  conflict: 'Someone else was approved for overlapping dates.',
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
        description="Tools you’ve asked to borrow, newest first."
      />
      {loans === undefined ? (
        <SkeletonList />
      ) : loans.length === 0 ? (
        <EmptyState icon={<Inbox className="size-8" />} title="No requests yet">
          Find something on the{' '}
          <Link href="/board" className="text-brand-700 font-medium underline">
            board
          </Link>{' '}
          and request it for the dates you need.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {loans.map((loan) => (
            <li key={loan._id}>
              <LoanCard
                loan={loan}
                counterpart={{ label: 'from', ...loan.lender }}
                detail={
                  loan.status === 'declined' && loan.declineReason ? (
                    <p className="text-stone-600">
                      {DECLINE_REASON[loan.declineReason]}
                    </p>
                  ) : loan.phase === 'overdue' ? (
                    <p className="text-red-700">
                      This loan is overdue. Please return it and ask{' '}
                      {loan.lender.displayName} to mark it returned.
                    </p>
                  ) : null
                }
                actions={
                  loan.status === 'requested' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      isPending={isPending(loan._id)}
                      onClick={() =>
                        perform(
                          loan._id,
                          () => cancel({ loanId: loan._id }),
                          'Request withdrawn.',
                        )
                      }
                    >
                      Withdraw request
                    </Button>
                  ) : null
                }
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
