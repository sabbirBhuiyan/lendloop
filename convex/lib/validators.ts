import { v, type Infer } from 'convex/values';

import type {
  ActivityKind,
  DeclineReason,
  LoanEventType,
  LoanStatus,
  Role,
  ToolCategory,
  ToolCondition,
} from './domain';

export const categoryValidator = v.union(
  v.literal('power_tools'),
  v.literal('hand_tools'),
  v.literal('garden'),
  v.literal('kitchen'),
  v.literal('camping'),
  v.literal('cleaning'),
  v.literal('ladders'),
  v.literal('other'),
);

export const conditionValidator = v.union(
  v.literal('new'),
  v.literal('like_new'),
  v.literal('good'),
  v.literal('fair'),
  v.literal('worn'),
);

export const loanStatusValidator = v.union(
  v.literal('requested'),
  v.literal('approved'),
  v.literal('declined'),
  v.literal('cancelled'),
  v.literal('returned'),
);

export const declineReasonValidator = v.union(
  v.literal('owner_declined'),
  v.literal('conflict'),
  v.literal('listing_removed'),
);

export const loanEventTypeValidator = v.union(
  v.literal('loan.requested'),
  v.literal('loan.approved'),
  v.literal('loan.declined'),
  v.literal('loan.cancelled'),
  v.literal('loan.returned'),
);

export const activityKindValidator = v.union(
  v.literal('notification_sent'),
  v.literal('notification_failed'),
  v.literal('notification_undeliverable'),
  v.literal('reminder_sent'),
  v.literal('reminder_failed'),
);

export const roleValidator = v.union(v.literal('admin'), v.literal('user'));

export const partyValidator = v.union(
  v.literal('lender'),
  v.literal('borrower'),
);
export type Party = Infer<typeof partyValidator>;

/*
 * Compile-time guards: the validators above must stay in lockstep with the
 * domain constants. Adding a category in one place but not the other fails
 * `tsc` instead of failing at runtime.
 */
type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

export type ValidatorDomainSync = [
  Assert<Equals<Infer<typeof categoryValidator>, ToolCategory>>,
  Assert<Equals<Infer<typeof conditionValidator>, ToolCondition>>,
  Assert<Equals<Infer<typeof loanStatusValidator>, LoanStatus>>,
  Assert<Equals<Infer<typeof declineReasonValidator>, DeclineReason>>,
  Assert<Equals<Infer<typeof loanEventTypeValidator>, LoanEventType>>,
  Assert<Equals<Infer<typeof activityKindValidator>, ActivityKind>>,
  Assert<Equals<Infer<typeof roleValidator>, Role>>,
];
