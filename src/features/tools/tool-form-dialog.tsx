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
import { useRef, useState, type FormEvent } from 'react';

import { CategoryGlyph } from '@/components/category-icon';
import { ChoiceGroup } from '@/components/ui/choice-group';
import { Dialog } from '@/components/ui/dialog';
import { Button, Field, Input, Textarea } from '@/components/ui/primitives';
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
  const [nameError, setNameError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof ToolDraft>(key: K, value: ToolDraft[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    // Our own checks and messages, not the browser's bubbles; the server
    // checks the same rules again.
    const name = form.name.trim();
    if (name.length < LIMITS.toolNameMin) {
      setNameError(
        name
          ? `Use at least ${LIMITS.toolNameMin} characters.`
          : 'Give the tool a name.',
      );
      nameRef.current?.focus();
      return;
    }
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
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <Field label="Name" htmlFor="tool-name" error={nameError}>
        <Input
          ref={nameRef}
          id="tool-name"
          name="name"
          aria-required
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? 'tool-name-error' : undefined}
          autoFocus
          autoComplete="off"
          maxLength={LIMITS.toolNameMax}
          value={form.name}
          onChange={(event) => {
            set('name', event.target.value);
            setNameError(null);
          }}
          placeholder="Cordless drill (18V)"
        />
      </Field>
      <ChoiceGroup
        legend="Category"
        name="category"
        className="grid-cols-2 sm:grid-cols-4"
        value={form.category}
        onChange={(value) => set('category', value)}
        options={TOOL_CATEGORIES.map((value) => ({
          value,
          label: CATEGORY_LABELS[value],
          icon: <CategoryGlyph category={value} />,
        }))}
      />
      <ChoiceGroup
        legend="Condition"
        name="condition"
        className="grid-cols-3 sm:grid-cols-5"
        value={form.condition}
        onChange={(value) => set('condition', value)}
        options={TOOL_CONDITIONS.map((value) => ({
          value,
          label: CONDITION_LABELS[value],
        }))}
      />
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
