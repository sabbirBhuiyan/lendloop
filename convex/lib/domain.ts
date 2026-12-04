/**
 * Domain vocabulary shared by Convex functions and the Next.js UI.
 * Pure TypeScript: no Convex server imports, safe to bundle client-side.
 */

export const TOOL_CATEGORIES = [
  'power_tools',
  'hand_tools',
  'garden',
  'kitchen',
  'camping',
  'cleaning',
  'ladders',
  'other',
] as const;
export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ToolCategory, string> = {
  power_tools: 'Power tools',
  hand_tools: 'Hand tools',
  garden: 'Garden',
  kitchen: 'Kitchen',
  camping: 'Camping',
  cleaning: 'Cleaning',
  ladders: 'Ladders & access',
  other: 'Other',
};

export const TOOL_CONDITIONS = [
  'new',
  'like_new',
  'good',
  'fair',
  'worn',
] as const;
export type ToolCondition = (typeof TOOL_CONDITIONS)[number];

export const CONDITION_LABELS: Record<ToolCondition, string> = {
  new: 'New',
  like_new: 'Like new',
  good: 'Good',
  fair: 'Fair',
  worn: 'Well used',
};

export const LOAN_STATUSES = [
  'requested',
  'approved',
  'declined',
  'cancelled',
  'returned',
] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const DECLINE_REASONS = [
  'owner_declined',
  'conflict',
  'listing_removed',
] as const;
export type DeclineReason = (typeof DECLINE_REASONS)[number];

/** Events Convex emits to n8n. Versioned by `schemaVersion` on the payload. */
export const LOAN_EVENT_TYPES = [
  'loan.requested',
  'loan.approved',
  'loan.declined',
  'loan.cancelled',
  'loan.returned',
] as const;
export type LoanEventType = (typeof LOAN_EVENT_TYPES)[number];

export const ACTIVITY_KINDS = [
  'notification_sent',
  'notification_failed',
  'notification_undeliverable',
  'reminder_sent',
  'reminder_failed',
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const ROLES = ['admin', 'user'] as const;
export type Role = (typeof ROLES)[number];

/** Input limits. Enforced server-side; mirrored in forms for UX only. */
export const LIMITS = {
  toolNameMin: 2,
  toolNameMax: 80,
  descriptionMax: 500,
  requestNoteMax: 280,
  removalReasonMin: 5,
  removalReasonMax: 200,
  trustReasonMax: 200,
  maxLoanDays: 30,
  maxAdvanceDays: 90,
  maxActiveListingsPerUser: 50,
  maxOpenRequestsPerUser: 10,
  maxPhotosPerTool: 3,
  /** Uploaded but not yet saved to a listing: one form's worth, plus slack. */
  maxPendingPhotos: 6,
  /** The browser sends about 0.4 to 0.8 MB (2048 px WebP or JPEG); this is the hard cap. */
  photoMaxBytes: 2_000_000,
  photoMinSide: 200,
  photoMaxSide: 2048,
} as const;
