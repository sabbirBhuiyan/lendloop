import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

import {
  activityKindValidator,
  categoryValidator,
  conditionValidator,
  declineReasonValidator,
  loanEventTypeValidator,
  loanStatusValidator,
  partyValidator,
  roleValidator,
} from './lib/validators';

export default defineSchema({
  /**
   * Local projection of the Clerk identity. Clerk owns authentication;
   * Convex owns authorization (`role`, `isTrustedLender`), so a role change
   * takes effect on the next request instead of waiting for a JWT to expire.
   */
  users: defineTable({
    tokenIdentifier: v.string(),
    /** Only stored when the identity provider reports it as verified. */
    email: v.optional(v.string()),
    /** First name only. Shown to other signed-in neighbours. */
    displayName: v.string(),
    role: roleValidator,
    isTrustedLender: v.boolean(),
  })
    .index('by_token', ['tokenIdentifier'])
    .index('by_email', ['email']),

  tools: defineTable({
    ownerId: v.id('users'),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    /**
     * Soft delete keeps loan history intact. `deleted` = owner removed it,
     * `removed` = an admin removed it (with an audited reason).
     */
    status: v.union(
      v.literal('active'),
      v.literal('deleted'),
      v.literal('removed'),
    ),
    updatedAt: v.number(),
  })
    // Unfiltered board/landing list, newest first (status, _creationTime).
    // eslint-disable-next-line @convex-dev/no-duplicate-indexes
    .index('by_status', ['status'])
    .index('by_status_category', ['status', 'category'])
    .index('by_owner_status', ['ownerId', 'status'])
    // Board search: one index per field, merged in tools.listBoard.
    .searchIndex('search_name', {
      searchField: 'name',
      filterFields: ['status', 'category'],
    })
    .searchIndex('search_description', {
      searchField: 'description',
      filterFields: ['status', 'category'],
    }),

  /**
   * A listing's photos, up to three. A row exists only for a file that
   * passed the upload checks and had its metadata stripped (photos.ts), so
   * nothing unchecked is ever served. Until the listing is saved, `toolId`
   * is unset; unsaved uploads are swept after an hour.
   */
  toolPhotos: defineTable({
    ownerId: v.id('users'),
    storageId: v.id('_storage'),
    toolId: v.optional(v.id('tools')),
    /** Random and unguessable: the photo's address (GET /photos/<key>). */
    key: v.string(),
    /** Order on the listing; 0 is the cover. */
    position: v.number(),
    width: v.number(),
    height: v.number(),
  })
    // A listing's photos; with toolId unset, unsaved uploads by age.
    .index('by_tool', ['toolId'])
    .index('by_owner_tool', ['ownerId', 'toolId'])
    .index('by_key', ['key']),

  /** A borrow request; becomes a loan once approved. */
  loans: defineTable({
    toolId: v.id('tools'),
    /** Denormalised lender id: enables owner-scoped indexes and checks. */
    ownerId: v.id('users'),
    borrowerId: v.id('users'),
    /** Inclusive calendar dates, `YYYY-MM-DD`, in LENDLOOP_TIMEZONE. */
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
    status: loanStatusValidator,
    declineReason: v.optional(declineReasonValidator),
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index('by_tool_status', ['toolId', 'status'])
    // Newest-first across all statuses ("Incoming" view) needs ownerId then
    // _creationTime, so this is not redundant with a status index.
    .index('by_owner', ['ownerId'])
    // Same reasoning: "My requests" lists every status newest-first, while
    // by_borrower_status serves the open-request cap and board badges.
    // eslint-disable-next-line @convex-dev/no-duplicate-indexes
    .index('by_borrower', ['borrowerId'])
    .index('by_borrower_status', ['borrowerId', 'status'])
    .index('by_status_endDate', ['status', 'endDate']),

  /**
   * Transactional outbox. Rows are written in the same transaction as the
   * state change they describe, then delivered to n8n by a scheduled action
   * with retries. Holds ids only: the recipient's contact details are
   * resolved at delivery time and never persisted here.
   */
  outbox: defineTable({
    type: loanEventTypeValidator,
    loanId: v.id('loans'),
    recipient: partyValidator,
    status: v.union(
      v.literal('pending'),
      v.literal('delivering'),
      v.literal('delivered'),
      v.literal('dead'),
    ),
    attempts: v.number(),
    nextAttemptAt: v.number(),
    leaseExpiresAt: v.optional(v.number()),
    lastError: v.optional(v.string()),
    deliveredAt: v.optional(v.number()),
  }).index('by_status_next', ['status', 'nextAttemptAt']),

  /** Automation activity shown on each loan ("Reminder sent 2 days ago"). */
  activity: defineTable({
    loanId: v.id('loans'),
    kind: activityKindValidator,
    /** Unique per logical event: makes n8n write-backs idempotent. */
    idempotencyKey: v.string(),
    recipient: v.optional(partyValidator),
    channel: v.optional(v.string()),
    occurredAt: v.number(),
  })
    .index('by_key', ['idempotencyKey'])
    .index('by_loan', ['loanId']),

  /** One row per (loan, calendar day). `reminderKey` = `${loanId}:${date}`. */
  reminders: defineTable({
    loanId: v.id('loans'),
    reminderKey: v.string(),
    status: v.union(v.literal('sent'), v.literal('failed')),
    channel: v.string(),
    reportCount: v.number(),
    updatedAt: v.number(),
  }).index('by_key', ['reminderKey']),

  /** Reported by the n8n error workflow so failed runs are visible in-app. */
  workflowFailures: defineTable({
    executionId: v.string(),
    workflowName: v.string(),
    failedNode: v.optional(v.string()),
    message: v.string(),
    occurredAt: v.number(),
  }).index('by_execution', ['executionId']),

  /** Single document holding today's date. Written by cron; see lib/clock.ts. */
  clock: defineTable({
    key: v.literal('today'),
    date: v.string(),
  }).index('by_key', ['key']),

  /** Append-only record of privileged actions. */
  auditLog: defineTable({
    /** Absent when the action came from the Convex CLI/dashboard. */
    actorId: v.optional(v.id('users')),
    action: v.union(
      v.literal('tool.removed_by_admin'),
      v.literal('user.trusted_lender_granted'),
      v.literal('user.trusted_lender_revoked'),
      v.literal('user.role_changed'),
      v.literal('outbox.retried'),
    ),
    targetId: v.string(),
    reason: v.optional(v.string()),
  }),
});
