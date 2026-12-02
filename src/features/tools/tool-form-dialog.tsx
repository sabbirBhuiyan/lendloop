'use client';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  LIMITS,
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  type ToolCategory,
  type ToolCondition,
} from '@convex/lib/domain';
import { useMutation } from 'convex/react';
import { useState, type FormEvent } from 'react';

import { Dialog } from '@/components/ui/dialog';
import {
  Button,
  Field,
  Input,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { FormError } from '@/features/shared/form-error';
import { usePerform } from '@/lib/use-perform';

export type ToolDraft = {
  _id?: Id<'tools'>;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
};

export const EMPTY_TOOL: ToolDraft = {
  name: '',
  category: 'power_tools',
  condition: 'good',
  description: '',
};

export function ToolFormDialog({
  draft,
  onClose,
}: {
  draft: ToolDraft | null;
  onClose: () => void;
}) {
  const isEditing = Boolean(draft?._id);
  return (
    <Dialog
      isOpen={draft !== null}
      onClose={onClose}
      title={isEditing ? 'Edit listing' : 'List a tool'}
      description={
        isEditing
          ? undefined
          : 'Neighbours see the name, category, condition and description, and your first name. Your email stays private.'
      }
    >
      {draft ? (
        <ToolForm key={draft._id ?? 'new'} initial={draft} onDone={onClose} />
      ) : null}
    </Dialog>
  );
}

function ToolForm({
  initial,
  onDone,
}: {
  initial: ToolDraft;
  onDone: () => void;
}) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const { perform, isBusy, error } = usePerform({ inline: true });
  const [form, setForm] = useState(initial);

  const set = <K extends keyof ToolDraft>(key: K, value: ToolDraft[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const fields = {
      name: form.name,
      category: form.category,
      condition: form.condition,
      description: form.description,
    };
    const toolId = form._id;
    const result = toolId
      ? await perform('save', () => update({ toolId, ...fields }))
      : await perform('save', () => create(fields));
    if (result.ok) onDone();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Name" htmlFor="tool-name">
        <Input
          id="tool-name"
          name="name"
          required
          aria-required
          autoFocus
          autoComplete="off"
          minLength={LIMITS.toolNameMin}
          maxLength={LIMITS.toolNameMax}
          value={form.name}
          onChange={(event) => set('name', event.target.value)}
          placeholder="Cordless drill (18V)"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category" htmlFor="tool-category">
          <Select
            id="tool-category"
            name="category"
            value={form.category}
            onChange={(event) =>
              set(
                'category',
                TOOL_CATEGORIES.find((value) => value === event.target.value) ??
                  form.category,
              )
            }
          >
            {TOOL_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Condition" htmlFor="tool-condition">
          <Select
            id="tool-condition"
            name="condition"
            value={form.condition}
            onChange={(event) =>
              set(
                'condition',
                TOOL_CONDITIONS.find((value) => value === event.target.value) ??
                  form.condition,
              )
            }
          >
            {TOOL_CONDITIONS.map((value) => (
              <option key={value} value={value}>
                {CONDITION_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field
        label="Short description"
        htmlFor="tool-description"
        hint={`${form.description.length} of ${LIMITS.descriptionMax}. Accessories, quirks, collection notes.`}
      >
        <Textarea
          id="tool-description"
          name="description"
          maxLength={LIMITS.descriptionMax}
          aria-describedby="tool-description-hint"
          value={form.description}
          onChange={(event) => set('description', event.target.value)}
        />
      </Field>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="quiet" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isPending={isBusy}>
          {form._id ? 'Save changes' : 'List tool'}
        </Button>
      </div>
    </form>
  );
}
