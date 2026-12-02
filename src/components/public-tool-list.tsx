'use client';

import type { api } from '@convex/_generated/api';
import { CATEGORY_LABELS } from '@convex/lib/domain';
import { usePreloadedQuery, type Preloaded } from 'convex/react';
import { useDeferredValue, useId, useState } from 'react';

import { ToolIcon } from './category-icon';

const VISIBLE_ROWS = 6;

/**
 * The street's shelf: every tool that is in right now (name and category
 * only, as the public query returns), on a notebook card with a field that
 * narrows the rows as you type.
 */
export function PublicToolList({
  preloaded,
}: {
  preloaded: Preloaded<typeof api.tools.listPublic>;
}) {
  const tools = usePreloadedQuery(preloaded);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query.trim().toLowerCase());
  const fieldId = useId();

  const matches = deferred
    ? tools.filter(
        (tool) =>
          tool.name.toLowerCase().includes(deferred) ||
          CATEGORY_LABELS[tool.category].toLowerCase().includes(deferred),
      )
    : tools;
  const shown = matches.slice(0, VISIBLE_ROWS);
  const hidden = matches.length - shown.length;

  return (
    <section aria-labelledby="shelf-heading" className="entry">
      <div className="entry-head">
        <h2
          id="shelf-heading"
          className="text-paper font-body text-md font-medium tracking-normal"
        >
          Available now
        </h2>
        <p className="num text-paper text-sm" aria-live="polite">
          {tools.length} in
        </p>
      </div>

      <div className="notebook px-5 pt-5 pb-4">
        <div className="field">
          <label htmlFor={fieldId}>Find a thing</label>
          <input
            id={fieldId}
            type="search"
            name="find"
            autoComplete="off"
            className="field-control"
            placeholder="Drill, ladder, tent"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      {tools.length === 0 ? (
        <p className="px-5 py-10 text-center">
          Nothing listed yet. Be the first to lend something.
        </p>
      ) : shown.length === 0 ? (
        <p className="px-5 py-10 text-center">
          Nothing called “{query.trim()}” is in right now.
        </p>
      ) : (
        <ul aria-label="Tools available now" className="border-ink border-t">
          {shown.map((tool, index) => (
            // The public projection intentionally carries no id.
            <li
              key={`${tool.name}-${index}`}
              className="border-rule flex min-h-16 items-center gap-4 border-b px-5 py-3 last:border-b-0"
            >
              <ToolIcon category={tool.category} name={tool.name} />
              <div className="min-w-0 flex-1">
                <p className="text-ink truncate font-medium">{tool.name}</p>
                <p className="text-sm">{CATEGORY_LABELS[tool.category]}</p>
              </div>
              <span className="chip chip-in">In</span>
            </li>
          ))}
        </ul>
      )}

      <p className="bg-paper-3 border-rule border-t px-5 py-2.5 text-sm">
        {hidden > 0 ? `${hidden} more on the board. ` : ''}Live from the board.
      </p>
    </section>
  );
}

export function PublicToolListSkeleton() {
  return (
    <div className="entry" role="status" aria-label="Loading tools">
      <div className="entry-head h-12" />
      <div className="space-y-3 p-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="bg-paper-3 h-12 animate-pulse rounded-[var(--radius-pill)] motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}
