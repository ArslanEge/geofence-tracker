import type { InputHTMLAttributes } from 'react';

interface NumberFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
  label: string;
  unit?: string;
  error?: string | null;
}

// A labelled number input with its unit inside the box and room for an
// error under it.
export default function NumberField({ id, label, unit, error, className = '', ...rest }: NumberFieldProps) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-error`}
          className={`h-10 w-full rounded-md border bg-surface pl-3 text-sm text-ink outline-none focus:border-primary ${
            unit ? 'pr-14' : 'pr-3'
          } ${error ? 'border-danger' : 'border-line'}`}
          {...rest}
        />
        {unit && (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-muted">
            {unit}
          </span>
        )}
      </div>
      <span id={`${id}-error`} aria-live="polite" className="min-h-[18px] text-[12.5px] text-danger-text">
        {error}
      </span>
    </div>
  );
}
