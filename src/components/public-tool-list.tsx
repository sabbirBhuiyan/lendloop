'use client';

import { CATEGORY_LABELS } from '@convex/lib/domain';
import type { api } from '@convex/_generated/api';
import { usePreloadedQuery, type Preloaded } from 'convex/react';
import { Wrench } from 'lucide-react';

import { CategoryIcon } from './category-icon';

export function PublicToolList({
  preloaded,
}: {
  preloaded: Preloaded<typeof api.tools.listPublic>;
}) {
  const tools = usePreloadedQuery(preloaded);

  if (tools.length === 0) {
    return (
      <div className="flex flex-col items-center py-10 text-center text-sm text-stone-500">
        <Wrench className="mb-2 size-6" aria-hidden />
        Nothing listed yet. Be the first to lend something!
      </div>
    );
  }

  return (
    <ul className="divide-y divide-stone-100" aria-label="Available tools">
      {tools.map((tool, index) => (
        // The public projection intentionally has no id.
        <li
          key={`${tool.name}-${index}`}
          className="flex items-center gap-3 py-3"
        >
          <CategoryIcon category={tool.category} />
          <span className="flex-1 font-medium text-stone-800">{tool.name}</span>
          <span className="text-xs text-stone-500">
            {CATEGORY_LABELS[tool.category]}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PublicToolListSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading tools">
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          className="h-10 animate-pulse rounded-lg bg-stone-100"
        />
      ))}
    </div>
  );
}
