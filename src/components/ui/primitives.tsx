import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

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
  children,
}: {
  tone?: ChipTone;
  children: ReactNode;
}) {
  return <span className={cx('chip', CHIP[tone])}>{children}</span>;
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
    <div className="sheet px-6 py-12 text-center">
      <h2 className="text-title">{title}</h2>
      {children ? (
        <p className="mx-auto mt-2 max-w-[48ch]">{children}</p>
      ) : null}
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** Loading, in the shape of a ruled sheet. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="sheet p-4" role="status" aria-label="Loading">
      <div className="bg-paper-3 mb-4 h-5 w-40 animate-pulse rounded-[var(--radius-pill)] motion-reduce:animate-none" />
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="bg-paper-3 h-12 animate-pulse rounded-[var(--radius-pill)] motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}

/** A field with its label inside the box, and an optional hint. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="field">
        <label htmlFor={htmlFor}>{label}</label>
        {children}
      </div>
      {hint ? (
        <p id={`${htmlFor}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx('field-control', props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx('field-control', props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea {...props} className={cx('field-control', props.className)} />
  );
}
