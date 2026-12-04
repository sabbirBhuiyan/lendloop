'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { CATEGORY_LABELS, CONDITION_LABELS } from '@convex/lib/domain';
import { useMutation, useQuery } from 'convex/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { ToolCover } from '@/components/tool-photo';
import { Dialog } from '@/components/ui/dialog';
import {
  Button,
  Chip,
  EmptyState,
  PageHeader,
  SkeletonRows,
} from '@/components/ui/primitives';
import { FormError } from '@/features/shared/form-error';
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

  // ?edit=<id> (Manage on the board) opens that tool's form once it loads.
  const editId = searchParams.get('edit');
  const [openedEdit, setOpenedEdit] = useState<string | null>(null);
  if (editId && editId !== openedEdit && tools) {
    setOpenedEdit(editId);
    const tool = tools.find((t) => t._id === editId);
    if (tool) setDraft(tool);
  }

  const closeForm = () => {
    setDraft(null);
    if (searchParams.has('new') || searchParams.has('edit')) {
      router.replace(pathname, { scroll: false });
    }
  };

  const listButton = (
    <Button variant="primary" onClick={() => setDraft(EMPTY_TOOL)}>
      <Plus className="size-4" aria-hidden /> List a tool
    </Button>
  );

  return (
    <>
      <PageHeader
        title="My listings"
        description="The tools you lend. Edit the details or take a listing down at any time."
        action={listButton}
      />

      {tools === undefined ? (
        <SkeletonRows />
      ) : tools.length === 0 ? (
        <EmptyState
          title="You haven’t listed anything yet"
          action={
            <Button onClick={() => setDraft(EMPTY_TOOL)}>
              List your first tool
            </Button>
          }
        >
          The ladder in the garage could save a neighbour a trip to the shop.
        </EmptyState>
      ) : (
        <div className="sheet overflow-x-clip">
          <table className="ruled-table">
            <caption className="visually-hidden">My listings</caption>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Status</th>
                <th scope="col">Requests</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tools.map((tool) => (
                <tr key={tool._id}>
                  <td>
                    <div className="flex items-start gap-3">
                      <ToolCover
                        name={tool.name}
                        category={tool.category}
                        photos={tool.photos}
                      />
                      <div className="min-w-0">
                        <p className="text-ink font-medium">{tool.name}</p>
                        <p className="text-sm">
                          {CATEGORY_LABELS[tool.category]},{' '}
                          {CONDITION_LABELS[tool.condition].toLowerCase()}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td data-label="Status">
                    {tool.availability.state === 'on_loan' ? (
                      tool.availability.isOverdue ? (
                        <Chip tone="due">
                          Overdue since {formatDate(tool.availability.until)}
                        </Chip>
                      ) : (
                        <Chip tone="out">
                          Out until {formatDate(tool.availability.until)}
                        </Chip>
                      )
                    ) : (
                      <Chip tone="in">Available</Chip>
                    )}
                  </td>
                  <td data-label="Requests">
                    {tool.pendingRequestCount > 0 ? (
                      <Link href="/incoming" className="link">
                        {tool.pendingRequestCount} waiting
                      </Link>
                    ) : (
                      <span className="text-sm">None waiting</span>
                    )}
                  </td>
                  <td className="text-right max-md:text-left">
                    <div className="inline-flex gap-1">
                      <Button
                        variant="quiet"
                        onClick={() => setDraft(tool)}
                        aria-label={`Edit ${tool.name}`}
                      >
                        <Pencil className="size-4" aria-hidden /> Edit
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          setDeleting({ _id: tool._id, name: tool.name })
                        }
                        aria-label={`Delete ${tool.name}`}
                      >
                        <Trash2 className="size-4" aria-hidden /> Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
  const { perform, isBusy, error, clearError } = usePerform({ inline: true });
  const close = () => {
    clearError();
    onClose();
  };
  return (
    <Dialog
      isOpen={tool !== null}
      onClose={close}
      title={tool ? `Delete the ${tool.name}?` : 'Delete listing'}
      description="Pending requests for it are declined and the borrowers emailed. Past loans stay in everyone’s history."
    >
      <FormError message={error} />
      <div className="dialog-actions">
        <Button variant="quiet" onClick={close} data-autofocus>
          Keep it
        </Button>
        <Button
          variant="primary"
          isPending={isBusy}
          onClick={async () => {
            if (!tool) return;
            const result = await perform('delete', () =>
              remove({ toolId: tool._id }),
            );
            if (result.ok) close();
          }}
        >
          Delete listing
        </Button>
      </div>
    </Dialog>
  );
}
