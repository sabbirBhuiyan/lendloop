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

export function RemoveToolDialog({
  tool,
  onClose,
}: {
  tool: { _id: Id<'tools'>; name: string } | null;
  onClose: () => void;
}) {
  const removeTool = useMutation(api.admin.removeTool);
  const { perform, isBusy, error, clearError } = usePerform({ inline: true });
  const [reason, setReason] = useState('');

  const close = () => {
    setReason('');
    clearError();
    onClose();
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!tool) return;
    const result = await perform('remove', () =>
      removeTool({ toolId: tool._id, reason }),
    );
    if (result.ok) close();
  };

  return (
    <Dialog
      isOpen={tool !== null}
      onClose={close}
      title={tool ? `Remove the ${tool.name}` : 'Remove listing'}
      description="A moderation action. Pending requests are declined and their borrowers emailed. The reason goes in the audit log."
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Reason" htmlFor="removal-reason">
          <Input
            id="removal-reason"
            name="reason"
            autoFocus
            required
            aria-required
            minLength={LIMITS.removalReasonMin}
            maxLength={LIMITS.removalReasonMax}
            aria-invalid={error ? true : undefined}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Prohibited item, duplicate listing"
          />
        </Field>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={close}>
            Keep listing
          </Button>
          <Button type="submit" variant="primary" isPending={isBusy}>
            Remove listing
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
