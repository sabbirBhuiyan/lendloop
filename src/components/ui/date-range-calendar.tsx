'use client';

import { daysBetween } from '@convex/lib/dates';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { DayPicker, type DateRange } from 'react-day-picker';
import { enGB } from 'react-day-picker/locale';

import { dateToIso, isoToDate } from '@/lib/calendar-dates';

/** A calendar-date range as ISO strings; `end` is unset mid-selection. */
export type IsoRange = { start?: string; end?: string };

type Booked = readonly { start: string; end: string }[];

/**
 * While the end is being chosen, the range the pointer (or keyboard focus)
 * would make: only a range that could actually be picked, so the preview
 * never promises a span over booked days or past the longest loan.
 */
function previewRange(
  value: IsoRange,
  pointed: string | undefined,
  booked: Booked,
  maxNights: number,
): { start: string; end: string } | undefined {
  if (!value.start || value.end || !pointed || pointed === value.start) {
    return undefined;
  }
  const [start, end] =
    pointed > value.start ? [value.start, pointed] : [pointed, value.start];
  if (daysBetween(start, end) > maxNights) return undefined;
  if (booked.some((period) => period.start <= end && start <= period.end)) {
    return undefined;
  }
  return { start, end };
}

/**
 * Range picker for a loan, on DayPicker (accessible grid, full keyboard
 * support) with the app's own styling (`.calendar` in globals.css). Taken
 * days are struck through and can't be chosen, and a range can't span them.
 * The chosen days sit in one band per week; while choosing the end, a
 * lighter band previews the range under the pointer.
 */
export function DateRangeCalendar({
  value,
  onChange,
  today,
  lastDay,
  booked,
  maxNights,
  labelledBy,
}: {
  value: IsoRange;
  onChange: (range: IsoRange) => void;
  today: string;
  /** The last day that can be chosen at all. */
  lastDay: string;
  booked: Booked;
  /** Longest range, in nights (a 30-day loan is 29 nights). */
  maxNights: number;
  labelledBy?: string;
}) {
  const [pointed, setPointed] = useState<string>();

  const selected: DateRange | undefined = value.start
    ? {
        from: isoToDate(value.start),
        to: value.end ? isoToDate(value.end) : undefined,
      }
    : undefined;
  const bookedRanges = booked.map((period) => ({
    from: isoToDate(period.start),
    to: isoToDate(period.end),
  }));
  const todayDate = isoToDate(today);
  const preview = previewRange(value, pointed, booked, maxNights);

  return (
    <div onMouseLeave={() => setPointed(undefined)}>
      <DayPicker
        mode="range"
        locale={enGB}
        aria-labelledby={labelledBy}
        className="calendar"
        selected={selected}
        onSelect={(range) => {
          setPointed(undefined);
          onChange({
            start: range?.from ? dateToIso(range.from) : undefined,
            end: range?.to ? dateToIso(range.to) : undefined,
          });
        }}
        onDayMouseEnter={(date) => setPointed(dateToIso(date))}
        onDayFocus={(date) => setPointed(dateToIso(date))}
        resetOnSelect
        excludeDisabled
        max={maxNights}
        disabled={[
          { before: todayDate },
          { after: isoToDate(lastDay) },
          ...bookedRanges,
        ]}
        modifiers={{
          booked: bookedRanges,
          bookedStart: bookedRanges.map((range) => range.from),
          bookedEnd: bookedRanges.map((range) => range.to),
          preview: preview
            ? { from: isoToDate(preview.start), to: isoToDate(preview.end) }
            : false,
          previewStart: preview ? isoToDate(preview.start) : false,
          previewEnd: preview ? isoToDate(preview.end) : false,
        }}
        modifiersClassNames={{
          booked: 'is-booked',
          bookedStart: 'is-booked-start',
          bookedEnd: 'is-booked-end',
          preview: 'is-preview',
          previewStart: 'is-preview-start',
          previewEnd: 'is-preview-end',
        }}
        today={todayDate}
        defaultMonth={selected?.from ?? todayDate}
        startMonth={todayDate}
        endMonth={isoToDate(lastDay)}
        showOutsideDays
        fixedWeeks
        components={{
          Chevron: ({ orientation }) =>
            orientation === 'left' ? (
              <ChevronLeft className="size-5" aria-hidden />
            ) : (
              <ChevronRight className="size-5" aria-hidden />
            ),
        }}
      />
    </div>
  );
}
