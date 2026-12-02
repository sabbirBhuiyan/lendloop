/**
 * Authorization policy, kept pure so every rule is unit-tested in one place.
 * Convex functions call these after loading the documents; the UI may call
 * them too, but only to hide buttons. The server decision is authoritative.
 */
import type { Role } from './domain';

type Viewer = { _id: string; role: Role };
type ToolRef = { ownerId: string };
type LoanRef = { ownerId: string; borrowerId: string };

export const isAdmin = (viewer: Viewer): boolean => viewer.role === 'admin';

/** Only the owner edits or deletes a listing; admins *remove* via moderation. */
export const canManageTool = (viewer: Viewer, tool: ToolRef): boolean =>
  tool.ownerId === viewer._id;

export const canModerateTool = (viewer: Viewer): boolean => isAdmin(viewer);

export const canRequestTool = (viewer: Viewer, tool: ToolRef): boolean =>
  tool.ownerId !== viewer._id;

export const canViewLoan = (viewer: Viewer, loan: LoanRef): boolean =>
  loan.ownerId === viewer._id ||
  loan.borrowerId === viewer._id ||
  isAdmin(viewer);

/** Approve / decline: the lender only. Admins do not decide on others' tools. */
export const canDecideLoan = (viewer: Viewer, loan: LoanRef): boolean =>
  loan.ownerId === viewer._id;

/** Withdraw a pending request: the borrower only. */
export const canCancelLoan = (viewer: Viewer, loan: LoanRef): boolean =>
  loan.borrowerId === viewer._id;

/**
 * Mark returned: the lender (who physically has the tool back), or an admin
 * resolving a dispute. Not the borrower, who could otherwise clear their own
 * overdue status and silence reminders.
 */
export const canMarkReturned = (viewer: Viewer, loan: LoanRef): boolean =>
  loan.ownerId === viewer._id || isAdmin(viewer);
