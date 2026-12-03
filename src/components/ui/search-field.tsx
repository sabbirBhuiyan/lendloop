'use client';

import { X } from 'lucide-react';
import { useRef } from 'react';

/**
 * A search field with the label inside the box and the app's own clear key
 * (the browser's is hidden in CSS). Escape clears too.
 */
export function SearchField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        type="search"
        name="find"
        autoComplete="off"
        enterKeyHint="search"
        className="field-control"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault();
            onChange('');
          }
        }}
      />
      {value ? (
        <button
          type="button"
          className="field-clear"
          aria-label={`Clear ${label.toLowerCase()}`}
          onClick={() => {
            onChange('');
            inputRef.current?.focus();
          }}
        >
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
