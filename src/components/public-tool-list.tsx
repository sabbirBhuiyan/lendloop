'use client';

import type { api } from '@convex/_generated/api';
import { CATEGORY_LABELS } from '@convex/lib/domain';
import { usePreloadedQuery, type Preloaded } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useDeferredValue, useId, useState } from 'react';

import { ToolIcon } from './category-icon';
import { SearchField } from './ui/search-field';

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
  const shown = withStableKeys(matches.slice(0, VISIBLE_ROWS));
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
          {tools.length === 1 ? '1 tool' : `${tools.length} tools`}
        </p>
      </div>

      <div className="notebook px-5 pt-5 pb-4">
        <SearchField
          id={fieldId}
          label="Find a thing"
          placeholder="Drill, ladder, tent"
          value={query}
          onChange={setQuery}
        />
      </div>

      {tools.length === 0 ? (
        <p className="px-5 py-10 text-center">
          Nothing listed yet. Be the first to lend something.
        </p>
      ) : shown.length === 0 ? (
        <p className="px-5 py-10 text-center">
          Nothing called “{query.trim()}” is available right now.
        </p>
      ) : (
        <ul
          aria-label="Tools available now"
          className="border-ink stagger border-t"
        >
          {shown.map(({ key, tool }) => (
            <li
              key={key}
              className="border-rule flex min-h-16 items-center gap-4 border-b px-5 py-3 last:border-b-0"
            >
              <ToolIcon category={tool.category} name={tool.name} />
              <div className="min-w-0 flex-1">
                <p className="text-ink truncate font-medium">{tool.name}</p>
                <p className="text-sm">{CATEGORY_LABELS[tool.category]}</p>
              </div>
              <span className="chip chip-in">Available</span>
            </li>
          ))}
        </ul>
      )}

      <p className="bg-paper-3 border-rule border-t px-5 py-2.5 text-sm">
        {hidden > 0 ? `And ${hidden} more. ` : ''}Updates live.
      </p>
    </section>
  );
}

type PublicTool = FunctionReturnType<typeof api.tools.listPublic>[number];

/**
 * The public projection carries no id on purpose, so key rows by what they
 * show (plus a count for duplicates). Index keys would recycle a row's DOM
 * for a different tool as the filter changes, and the arriving tool would
 * not animate in.
 */
function withStableKeys(tools: PublicTool[]) {
  const seen = new Map<string, number>();
  return tools.map((tool) => {
    const base = `${tool.category}:${tool.name}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return { key: `${base}#${count}`, tool };
  });
}

/** The shelf when the backend can't be reached: the page around it still works. */
export function PublicToolListUnavailable() {
  return (
    <section aria-labelledby="shelf-heading" className="entry">
      <div className="entry-head">
        <h2
          id="shelf-heading"
          className="text-paper font-body text-md font-medium tracking-normal"
        >
          Available now
        </h2>
      </div>
      <div className="notebook px-5 py-8">
        <p role="status" className="max-w-[40ch]">
          The shelf can’t be shown right now. Refresh the page in a moment.
        </p>
      </div>
    </section>
  );
}

export function PublicToolListSkeleton() {
  return (
    <div className="entry" role="status" aria-label="Loading tools">
      <div className="entry-head h-12" />
      <div className="skeleton-set space-y-3 p-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="skeleton h-12" />
        ))}
      </div>
    </div>
  );
}
