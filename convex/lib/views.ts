/**
 * Return validators for user-facing queries. Besides documenting the API,
 * Convex enforces them at runtime: a field that is not declared here (an
 * email, an internal id, a note) cannot leak to another user by accident.
 */
import { v } from 'convex/values';

import {
  activityKindValidator,
  categoryValidator,
  conditionValidator,
  declineReasonValidator,
  loanStatusValidator,
  partyValidator,
} from './validators';

export const personView = v.object({
  displayName: v.string(),
  isTrustedLender: v.boolean(),
});

export const availabilityView = v.union(
  v.object({
    state: v.literal('available'),
    nextBookedFrom: v.optional(v.string()),
  }),
  v.object({
    state: v.literal('on_loan'),
    until: v.string(),
    isOverdue: v.boolean(),
  }),
);

export const activityView = v.object({
  kind: activityKindValidator,
  recipient: v.optional(partyValidator),
  channel: v.optional(v.string()),
  occurredAt: v.number(),
});

export const loanPhaseView = v.union(
  v.literal('pending'),
  v.literal('upcoming'),
  v.literal('active'),
  v.literal('overdue'),
  v.literal('closed'),
);

/** A listing photo for other neighbours: where it is and its shape. */
export const photoView = v.object({
  url: v.string(),
  width: v.number(),
  height: v.number(),
});

export const toolSummaryView = v.union(
  v.null(),
  v.object({
    name: v.string(),
    category: categoryValidator,
    isListed: v.boolean(),
    /** The listing's cover photo, to recognise the tool at a glance. */
    cover: v.union(photoView, v.null()),
  }),
);

/** The owner's own photos also carry their id, to keep or drop them on edit. */
export const ownPhotoView = v.object({
  _id: v.id('toolPhotos'),
  url: v.string(),
  width: v.number(),
  height: v.number(),
});

export const boardToolView = v.object({
  _id: v.id('tools'),
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
  owner: personView,
  isMine: v.boolean(),
  /** Cover first; empty when the lender added none. */
  photos: v.array(photoView),
  availability: availabilityView,
  /** Days the tool is taken; `isLate`: out past its end date, held through today. */
  bookedPeriods: v.array(
    v.object({ start: v.string(), end: v.string(), isLate: v.boolean() }),
  ),
  myPendingRequest: v.union(
    v.null(),
    v.object({ startDate: v.string(), endDate: v.string() }),
  ),
});

export const myToolView = v.object({
  _id: v.id('tools'),
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
  photos: v.array(ownPhotoView),
  availability: availabilityView,
  pendingRequestCount: v.number(),
});

const loanBase = {
  _id: v.id('loans'),
  startDate: v.string(),
  endDate: v.string(),
  status: loanStatusValidator,
  phase: loanPhaseView,
  toolId: v.id('tools'),
  tool: toolSummaryView,
  requestedAt: v.number(),
  decidedAt: v.optional(v.number()),
  returnedAt: v.optional(v.number()),
  activity: v.array(activityView),
};

export const myRequestView = v.object({
  ...loanBase,
  declineReason: v.optional(declineReasonValidator),
  lender: personView,
});

/** Totals only: never who lent to them, what, or when. */
export const borrowerRecordView = v.object({
  borrowed: v.number(),
  late: v.number(),
});

export const incomingRequestView = v.object({
  ...loanBase,
  note: v.optional(v.string()),
  borrower: personView,
  /** On pending requests only: what the lender needs to decide. */
  borrowerRecord: v.optional(borrowerRecordView),
});

/** A lender as other neighbours see them: first name, totals, listings. */
export const lenderProfileView = v.object({
  displayName: v.string(),
  isTrustedLender: v.boolean(),
  isYou: v.boolean(),
  memberSince: v.number(),
  lent: v.number(),
  answers: v.union(
    v.literal('hour'),
    v.literal('few_hours'),
    v.literal('day'),
    v.null(),
  ),
  listings: v.array(
    v.object({
      _id: v.id('tools'),
      name: v.string(),
      category: categoryValidator,
      cover: v.union(photoView, v.null()),
      isAvailable: v.boolean(),
    }),
  ),
});

/** One loan, as little as a live pop-up needs to say what changed. */
const noticeView = v.object({
  _id: v.id('loans'),
  status: loanStatusValidator,
  toolName: v.string(),
  /** The other party's first name. */
  otherName: v.string(),
});
export const loanNoticesView = v.object({
  mine: v.array(noticeView),
  incoming: v.array(noticeView),
});
