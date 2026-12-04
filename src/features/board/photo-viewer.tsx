'use client';

import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  type ToolCategory,
  type ToolCondition,
} from '@convex/lib/domain';

import { PhotoGallery } from '@/components/photo-gallery';
import type { ToolPhoto } from '@/components/tool-photo';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/primitives';

type ViewableTool = {
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  photos: ToolPhoto[];
  owner: { displayName: string };
  isMine: boolean;
};

/** A listing's photos, large, with the way to borrow it right there. */
export function PhotoViewer({
  tool,
  onClose,
  onRequest,
}: {
  tool: ViewableTool | null;
  onClose: () => void;
  /** Absent when it can't be requested (your own, or already requested). */
  onRequest?: () => void;
}) {
  return (
    <Dialog
      isOpen={tool !== null}
      onClose={onClose}
      title={tool?.name ?? 'Photos'}
      description={
        tool
          ? `${CATEGORY_LABELS[tool.category]}, ${CONDITION_LABELS[tool.condition].toLowerCase()}. Lent by ${tool.isMine ? 'you' : tool.owner.displayName}.`
          : undefined
      }
    >
      {tool ? (
        <>
          <PhotoGallery key={tool.name} photos={tool.photos} name={tool.name} />
          <div className="dialog-actions">
            <Button variant="quiet" onClick={onClose}>
              Close
            </Button>
            {onRequest ? (
              <Button variant="primary" onClick={onRequest}>
                Request
              </Button>
            ) : null}
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
