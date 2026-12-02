'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { LIMITS } from '@convex/lib/domain';
import { useMutation } from 'convex/react';
import { useState, type FormEvent } from 'react';

import { Dialog } from '@/components/ui/dialog';
import { Button, Field, Input } from '@/components/ui/primitives';
import { usePerform } from '@/lib/use-perform';

export function RemoveToolDialog({
  tool,
  onClose,
}: {
  tool: { _id: Id<'tools'>; name: string } | null;
  onClose: () => void;
}) {
  const removeTool = useMutation(api.admin.removeTool);
  const { perform, isBusy } = usePerform();
  const [reason, setReason] = useState('');

  const close = () => {
    setReason('');
    onClose();
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!tool) return;
    const result = await perform(
      'remove',
      () => removeTool({ toolId: tool._id, reason }),
      'Listing removed. Pending requests were declined.',
    );
    if (result.ok) close();
  };

  return (
    <Dialog
      isOpen={tool !== null}
      onClose={close}
      title={tool ? `Remove “${tool.name}”?` : 'Remove listing'}
      description="Moderation action. Pending requests are declined and their borrowers notified. The reason is recorded in the audit log."
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Reason" htmlFor="removal-reason">
          <Input
            id="removal-reason"
            required
            minLength={LIMITS.removalReasonMin}
            maxLength={LIMITS.removalReasonMax}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Prohibited item, duplicate listing"
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Keep listing
          </Button>
          <Button type="submit" variant="danger" isPending={isBusy}>
            Remove listing
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
