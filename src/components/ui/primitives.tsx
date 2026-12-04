import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'secondary' | 'quiet';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: '',
  quiet: 'btn-quiet',
};

/** A moulded key. `sm` is the app density (40px, 44px hit area). */
export function Button({
  variant = 'secondary',
  size = 'sm',
  isPending = false,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  isPending?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || isPending}
      aria-busy={isPending || undefined}
      className={cx(
        'btn whitespace-nowrap',
        size === 'sm' && 'btn-sm',
        VARIANT[variant],
        className,
      )}
    >
      {isPending ? (
        <span
          aria-hidden
          className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
        />
      ) : null}
      {children}
    </button>
  );
}

export type ChipTone = 'neutral' | 'in' | 'out' | 'due' | 'ink';

const CHIP: Record<ChipTone, string> = {
  neutral: '',
  in: 'chip-in',
  out: 'chip-out',
  due: 'chip-due',
  ink: 'chip-ink',
};

/** A state chip: green is in, an outline is out, tangerine needs a hand. */
export function Chip({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: ChipTone;
  className?: string;
  children: ReactNode;
}) {
  return <span className={cx('chip', CHIP[tone], className)}>{children}</span>;
}

/** A section's title, its count as a badge, and an optional hint below. */
export function SectionHeading({
  id,
  title,
  count,
  hint,
}: {
  id: string;
  title: string;
  count?: number;
  hint?: string;
}) {
  return (
    <div className="mb-4">
      <h2 id={id} className="text-title flex items-center gap-2.5">
        {title}
        {/* Read as "Out with you 2"; flex drops the space visually. */}
        {count !== undefined ? ' ' : null}
        {count !== undefined ? (
          <span className="bg-ink text-paper font-body num inline-grid h-6 min-w-6 place-items-center rounded-[var(--radius-pill)] px-2 text-xs font-semibold tracking-normal">
            {count}
          </span>
        ) : null}
      </h2>
      {hint ? <p className="text-muted mt-1 text-sm">{hint}</p> : null}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-3xl">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-[60ch]">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/** What belongs here, and the one action that fills it. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="sheet px-6 py-10 sm:px-8">
      <h2 className="text-title">{title}</h2>
      {children ? <p className="mt-2 max-w-[48ch]">{children}</p> : null}
      {action ? <div className="mt-6 flex">{action}</div> : null}
    </div>
  );
}

/** Loading, in the shape of a ruled sheet. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="sheet skeleton-set p-4" role="status" aria-label="Loading">
      <div className="skeleton mb-4 h-5 w-40" />
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="skeleton h-12" />
        ))}
      </div>
    </div>
  );
}

/**
 * A field with its label inside the box, an optional hint and an error.
 * The control describes itself with `${htmlFor}-hint` / `${htmlFor}-error`.
 */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="field">
        <label htmlFor={htmlFor}>{label}</label>
        {children}
      </div>
      {error ? (
        <p id={`${htmlFor}-error`} className="field-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input(props: ComponentProps<'input'>) {
  return <input {...props} className={cx('field-control', props.className)} />;
}

export function Textarea(props: ComponentProps<'textarea'>) {
  return (
    <textarea {...props} className={cx('field-control', props.className)} />
  );
}
