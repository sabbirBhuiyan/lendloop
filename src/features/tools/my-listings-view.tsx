'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { CATEGORY_LABELS, CONDITION_LABELS } from '@convex/lib/domain';
import { useMutation, useQuery } from 'convex/react';
import { PackageOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { CategoryIcon } from '@/components/category-icon';
import { Dialog } from '@/components/ui/dialog';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SkeletonList,
} from '@/components/ui/primitives';
import { formatDate } from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

import { EMPTY_TOOL, ToolFormDialog, type ToolDraft } from './tool-form-dialog';

export function MyListingsView() {
  const tools = useQuery(api.tools.listMine);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [draft, setDraft] = useState<ToolDraft | null>(
    searchParams.get('new') === '1' ? EMPTY_TOOL : null,
  );
  const [deleting, setDeleting] = useState<{
    _id: Id<'tools'>;
    name: string;
  } | null>(null);

  const closeForm = () => {
    setDraft(null);
    if (searchParams.has('new')) router.replace(pathname, { scroll: false });
  };

  return (
    <>
      <PageHeader
        title="My listings"
        description="Tools you’re lending. Edit details or take a listing down at any time."
        action={
          <Button onClick={() => setDraft(EMPTY_TOOL)}>
            <Plus className="size-4" aria-hidden /> List a tool
          </Button>
        }
      />

      {tools === undefined ? (
        <SkeletonList />
      ) : tools.length === 0 ? (
        <EmptyState
          icon={<PackageOpen className="size-8" />}
          title="You haven’t listed anything yet"
        >
          That ladder in the garage could make someone’s weekend.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {tools.map((tool) => (
            <li key={tool._id}>
              <Card className="flex flex-wrap items-center gap-4 p-5">
                <CategoryIcon category={tool.category} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-stone-900">{tool.name}</h2>
                  <p className="text-xs text-stone-500">
                    {CATEGORY_LABELS[tool.category]} ·{' '}
                    {CONDITION_LABELS[tool.condition]}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {tool.availability.state === 'on_loan' ? (
                    <Badge tone={tool.availability.isOverdue ? 'red' : 'amber'}>
                      {tool.availability.isOverdue
                        ? 'Overdue since'
                        : 'On loan until'}{' '}
                      {formatDate(tool.availability.until)}
                    </Badge>
                  ) : (
                    <Badge tone="green">Available</Badge>
                  )}
                  {tool.pendingRequestCount > 0 ? (
                    <Link href="/incoming">
                      <Badge tone="blue">
                        {tool.pendingRequestCount} pending request
                        {tool.pendingRequestCount === 1 ? '' : 's'}
                      </Badge>
                    </Link>
                  ) : null}
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDraft(tool)}
                    aria-label={`Edit ${tool.name}`}
                  >
                    <Pencil className="size-4" aria-hidden /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setDeleting({ _id: tool._id, name: tool.name })
                    }
                    aria-label={`Delete ${tool.name}`}
                  >
                    <Trash2 className="size-4" aria-hidden /> Delete
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <ToolFormDialog draft={draft} onClose={closeForm} />
      <DeleteDialog tool={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

function DeleteDialog({
  tool,
  onClose,
}: {
  tool: { _id: Id<'tools'>; name: string } | null;
  onClose: () => void;
}) {
  const remove = useMutation(api.tools.remove);
  const { perform, isBusy } = usePerform();
  return (
    <Dialog
      isOpen={tool !== null}
      onClose={onClose}
      title={tool ? `Delete “${tool.name}”?` : 'Delete listing'}
      description="Pending requests for it will be declined and the borrowers notified. Past loans stay in everyone’s history."
    >
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Keep it
        </Button>
        <Button
          variant="danger"
          isPending={isBusy}
          onClick={async () => {
            if (!tool) return;
            const result = await perform(
              'delete',
              () => remove({ toolId: tool._id }),
              'Listing deleted.',
            );
            if (result.ok) onClose();
          }}
        >
          Delete listing
        </Button>
      </div>
    </Dialog>
  );
}
