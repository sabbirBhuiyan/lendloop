'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { addDays, daysBetween } from '@convex/lib/dates';
import { LIMITS } from '@convex/lib/domain';
import { useMutation, useQuery } from 'convex/react';
import { useId, useState, type FormEvent } from 'react';

import { PhotoStrip, type ToolPhoto } from '@/components/tool-photo';
import {
  DateRangeCalendar,
  type IsoRange,
} from '@/components/ui/date-range-calendar';
import { Dialog } from '@/components/ui/dialog';
import { Button, Field, Textarea } from '@/components/ui/primitives';
import { FormError } from '@/features/shared/form-error';
import { Period } from '@/features/shared/period';
import { formatDate, localToday } from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

type RequestableTool = {
  _id: Id<'tools'>;
  name: string;
  owner: { displayName: string };
  availability:
    | { state: 'available' }
    | { state: 'on_loan'; until: string; isOverdue: boolean };
  /** Taken days; `isLate`: still out past its end date, held through today. */
  bookedPeriods: { start: string; end: string; isLate: boolean }[];
  photos: ToolPhoto[];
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
          ? `Choose the days you need it. ${tool.owner.displayName} gets an email and can approve or decline.`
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
  const [range, setRange] = useState<IsoRange>({});
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const calendarLabelId = useId();

  // The community's today, as the server will judge the request; the
  // browser's own date until it loads (or before the clock first ticks).
  const serverToday = useQuery(api.clock.today);
  const today =
    serverToday && serverToday > '1970-01-01' ? serverToday : localToday();
  const latestStart = addDays(today, LIMITS.maxAdvanceDays);
  // A start on its own is a one-day loan until a later day is picked.
  const start = range.start;
  const end = range.end ?? range.start;
  const days = start && end ? daysBetween(start, end) + 1 : 0;
  const isLate =
    tool.availability.state === 'on_loan' && tool.availability.isOverdue;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!start || !end) {
      setProblem('Pick the days you need it.');
      return;
    }
    if (start > latestStart) {
      setProblem(
        `A loan can start at most ${LIMITS.maxAdvanceDays} days from today.`,
      );
      return;
    }
    const result = await perform('request', () =>
      request({
        toolId: tool._id,
        startDate: start,
        endDate: end,
        note: note.trim() || undefined,
      }),
    );
    if (result.ok) onDone();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {tool.photos.length > 0 ? (
        <PhotoStrip photos={tool.photos} name={tool.name} />
      ) : null}
      {isLate && tool.availability.state === 'on_loan' ? (
        <p className="border-l-accent bg-paper-3 rounded-[var(--radius-pill)] border-l-4 px-4 py-3 text-sm">
          <span className="text-ink font-medium">Not back yet.</span> It was due
          back on {formatDate(tool.availability.until)}, so it can’t go out
          today. You can ask for later dates; {tool.owner.displayName} approves
          once it’s returned.
        </p>
      ) : null}

      <fieldset>
        <legend id={calendarLabelId} className="visually-hidden">
          Days you need it
        </legend>
        <div className="sheet px-3 pt-2 pb-3">
          <DateRangeCalendar
            labelledBy={calendarLabelId}
            value={range}
            onChange={(next) => {
              setRange(next);
              setProblem(null);
            }}
            today={today}
            lastDay={addDays(latestStart, LIMITS.maxLoanDays - 1)}
            booked={tool.bookedPeriods}
            maxNights={LIMITS.maxLoanDays - 1}
          />
          <div className="text-muted flex flex-wrap gap-x-5 gap-y-1 px-1 pt-2 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="calendar-key-today" /> Today
            </span>
            {tool.bookedPeriods.length > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="calendar-key-booked" /> Booked
              </span>
            ) : null}
          </div>
        </div>
        <p aria-live="polite" className="mt-3 min-h-[1lh] text-sm">
          {!start || !end ? (
            'Pick the first day you need it.'
          ) : (
            <>
              <span className="text-ink font-medium">
                <Period start={start} end={end} />, {days}{' '}
                {days === 1 ? 'day' : 'days'}.
              </span>{' '}
              {range.end
                ? 'Pick another day to start again.'
                : `Pick a later day to keep it longer (up to ${LIMITS.maxLoanDays} days).`}
            </>
          )}
        </p>
      </fieldset>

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
      <FormError message={problem ?? error} />
      <div className="dialog-actions">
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
