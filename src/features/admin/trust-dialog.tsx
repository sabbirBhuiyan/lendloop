'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { LIMITS } from '@convex/lib/domain';
import { useMutation } from 'convex/react';
import { useState, type FormEvent } from 'react';

import { Dialog } from '@/components/ui/dialog';
import { Button, Field, Input } from '@/components/ui/primitives';
import { FormError } from '@/features/shared/form-error';
import { usePerform } from '@/lib/use-perform';

export type TrustChange = {
  userId: Id<'users'>;
  name: string;
  /** What the badge becomes: true gives it, false takes it away. */
  isTrusted: boolean;
};

/**
 * Giving or taking the Trusted Lender badge, with an optional reason for
 * the audit log (next to the action, so the next admin knows why).
 */
export function TrustDialog({
  change,
  onClose,
}: {
  change: TrustChange | null;
  onClose: () => void;
}) {
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const { perform, isBusy, error, clearError } = usePerform({ inline: true });
  const [reason, setReason] = useState('');

  const close = () => {
    setReason('');
    clearError();
    onClose();
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!change) return;
    const result = await perform('trust', () =>
      setTrusted({
        userId: change.userId,
        isTrusted: change.isTrusted,
        ...(reason.trim() ? { reason } : {}),
      }),
    );
    if (result.ok) close();
  };

  const isGranting = change?.isTrusted ?? true;
  const name = change?.name ?? 'this neighbour';
  return (
    <Dialog
      isOpen={change !== null}
      onClose={close}
      title={
        isGranting
          ? `Mark ${name} as a trusted lender`
          : `Revoke ${name}’s trusted badge`
      }
      description={
        isGranting
          ? `${name} gets a Trusted lender badge beside their name on the board, so borrowers know they lend reliably.`
          : `The Trusted lender badge comes off ${name}’s name on the board. Their listings and loans are unchanged.`
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field
          label="Reason (optional)"
          htmlFor="trust-reason"
          hint="Goes in the audit log for other admins. Not shown to them."
        >
          <Input
            id="trust-reason"
            name="reason"
            data-autofocus
            autoComplete="off"
            maxLength={LIMITS.trustReasonMax}
            aria-describedby="trust-reason-hint"
            aria-invalid={error ? true : undefined}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={
              isGranting
                ? 'Lent reliably for months'
                : 'Tools came back late twice'
            }
          />
        </Field>
        <FormError message={error} />
        <div className="dialog-actions">
          <Button variant="quiet" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isPending={isBusy}>
            {isGranting ? 'Mark trusted' : 'Revoke badge'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
