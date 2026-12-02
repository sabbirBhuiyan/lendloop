'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { LIMITS } from '@convex/lib/domain';
import { useMutation } from 'convex/react';
import { useState, type FormEvent } from 'react';

import { Dialog } from '@/components/ui/dialog';
import { Button, Field, Input, Textarea } from '@/components/ui/primitives';
import { formatPeriod, localToday } from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

type RequestableTool = {
  _id: Id<'tools'>;
  name: string;
  owner: { displayName: string };
  bookedPeriods: { start: string; end: string }[];
};

export function RequestDialog({
  tool,
  onClose,
}: {
  tool: RequestableTool | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      isOpen={tool !== null}
      onClose={onClose}
      title={tool ? `Borrow “${tool.name}”` : 'Borrow'}
      description={
        tool
          ? `${tool.owner.displayName} will be notified and can approve or decline.`
          : undefined
      }
    >
      {tool ? (
        <RequestForm key={tool._id} tool={tool} onDone={onClose} />
      ) : null}
    </Dialog>
  );
}

function RequestForm({
  tool,
  onDone,
}: {
  tool: RequestableTool;
  onDone: () => void;
}) {
  const request = useMutation(api.loans.request);
  const { perform, isBusy } = usePerform();
  const today = localToday();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [note, setNote] = useState('');

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = await perform(
      'request',
      () =>
        request({
          toolId: tool._id,
          startDate,
          endDate,
          note: note.trim() || undefined,
        }),
      'Request sent. We’ll let you know when they respond.',
    );
    if (result.ok) onDone();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="From" htmlFor="start-date">
          <Input
            id="start-date"
            type="date"
            required
            min={today}
            value={startDate}
            onChange={(event) => {
              setStartDate(event.target.value);
              if (event.target.value > endDate) setEndDate(event.target.value);
            }}
          />
        </Field>
        <Field label="Until (inclusive)" htmlFor="end-date">
          <Input
            id="end-date"
            type="date"
            required
            min={startDate}
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </Field>
      </div>
      {tool.bookedPeriods.length > 0 ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
          Already booked:{' '}
          {tool.bookedPeriods
            .map((period) => formatPeriod(period.start, period.end))
            .join(', ')}
        </p>
      ) : null}
      <Field
        label="Note for the owner (optional)"
        htmlFor="request-note"
        hint={`Up to ${LIMITS.requestNoteMax} characters. Only the owner sees this.`}
      >
        <Textarea
          id="request-note"
          maxLength={LIMITS.requestNoteMax}
          aria-describedby="request-note-hint"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="What’s it for? When can you pick it up?"
        />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" isPending={isBusy}>
          Send request
        </Button>
      </div>
    </form>
  );
}
