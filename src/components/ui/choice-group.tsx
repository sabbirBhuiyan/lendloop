import type { ReactNode } from 'react';

import { cx } from './primitives';

/**
 * A short list of options shown all at once instead of a dropdown: native
 * radio inputs (so arrow keys, forms and screen readers work as usual)
 * dressed as keys (`.choice` in globals.css).
 */
export function ChoiceGroup<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  className,
  isStacked = false,
}: {
  legend: string;
  name: string;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /** Icon above the label from tablet width up, for narrow grid columns. */
  isStacked?: boolean;
}) {
  return (
    <fieldset>
      <legend className="field-legend">{legend}</legend>
      <div className={cx('grid gap-2', className)}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cx('choice', isStacked && 'choice-stacked')}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="visually-hidden"
            />
            {option.icon}
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
