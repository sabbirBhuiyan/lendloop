'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { LIMITS } from '@convex/lib/domain';
import { useMutation } from 'convex/react';
import { useState, type FormEvent } from 'react';

import { Dialog } from '@/components/ui/dialog';
import { Button, Field, Input, Textarea } from '@/components/ui/primitives';
import { FormError } from '@/features/shared/form-error';
import { Period } from '@/features/shared/period';
import { localToday } from '@/lib/format';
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
      title={tool ? `Borrow the ${tool.name}` : 'Borrow'}
      description={
        tool
          ? `${tool.owner.displayName} gets an email and can approve or decline.`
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
  const { perform, isBusy, error } = usePerform({ inline: true });
  const today = localToday();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [note, setNote] = useState('');

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = await perform('request', () =>
      request({
        toolId: tool._id,
        startDate,
        endDate,
        note: note.trim() || undefined,
      }),
    );
    if (result.ok) onDone();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From" htmlFor="start-date">
          <Input
            id="start-date"
            name="startDate"
            autoFocus
            type="date"
            required
            aria-required
            min={today}
            value={startDate}
            onChange={(event) => {
              setStartDate(event.target.value);
              if (event.target.value > endDate) setEndDate(event.target.value);
            }}
          />
        </Field>
        <Field label="Until, inclusive" htmlFor="end-date">
          <Input
            id="end-date"
            name="endDate"
            type="date"
            required
            aria-required
            min={startDate}
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </Field>
      </div>
      {tool.bookedPeriods.length > 0 ? (
        <p className="bg-paper-3 rounded-[var(--radius-pill)] px-3 py-2 text-sm">
          Already booked:{' '}
          {tool.bookedPeriods.map((period, index) => (
            <span key={period.start} className="text-ink">
              {index > 0 ? ', ' : ''}
              <Period start={period.start} end={period.end} />
            </span>
          ))}
        </p>
      ) : null}
      <Field
        label="Note for the owner (optional)"
        htmlFor="request-note"
        hint={`Up to ${LIMITS.requestNoteMax} characters. Only the owner sees it.`}
      >
        <Textarea
          id="request-note"
          name="note"
          maxLength={LIMITS.requestNoteMax}
          aria-describedby="request-note-hint"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="What it’s for, when you can collect"
        />
      </Field>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="quiet" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isPending={isBusy}>
          Send request
        </Button>
      </div>
    </form>
  );
}
