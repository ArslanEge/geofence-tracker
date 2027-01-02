import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import Button from '../components/Button';
import { useDialogs } from './dialogs';
import type { DialogRequest } from './dialogs';

// Draws the dialog requested through useDialogs(). Keyed by request, so
// every dialog starts with fresh state.
export default function DialogHost() {
  const { current } = useDialogs();
  return current ? <DialogPanel key={current.id} current={current} /> : null;
}

// Escape or a click on the backdrop cancels; focus goes to the confirm
// button (or the text field) and back to where it was when the dialog closes.
function DialogPanel({ current }: { current: DialogRequest }) {
  const [value, setValue] = useState(current.value ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => {
      if (current.kind === 'prompt') {
        inputRef.current?.focus();
        inputRef.current?.select();
      } else {
        confirmRef.current?.focus();
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      previous?.focus?.();
    };
  }, [current]);

  const trimmed = value.trim();
  const cancel = () => current.resolve(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (current.kind === 'prompt') {
      if (trimmed) current.resolve(trimmed);
    } else {
      current.resolve(true);
    }
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      cancel();
    }
  }

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[70] grid place-items-center bg-scrim p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) cancel();
      }}
      onKeyDown={handleKeyDown}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby={current.message ? 'dialog-message' : undefined}
        onSubmit={submit}
        className="animate-dialog-in flex w-full max-w-[440px] flex-col rounded-lg border border-line bg-surface shadow-[0_16px_48px_rgba(15,42,27,0.24)]"
      >
        <div className="px-6 pt-5 pb-2">
          <h2 id="dialog-title" className="m-0 text-[17px] font-bold">
            {current.title}
          </h2>
          {current.message && (
            <p id="dialog-message" className="m-0 mt-1.5 text-[13.5px] leading-relaxed text-muted">
              {current.message}
            </p>
          )}
        </div>

        {current.kind === 'prompt' && (
          <div className="px-6 pt-2 pb-4">
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={current.placeholder}
              aria-label={current.title}
              maxLength={120}
              className="h-10 w-full rounded-md border border-line bg-sunken px-3 text-sm outline-none focus:border-primary"
            />
          </div>
        )}

        <div className="mt-3 flex justify-end gap-2 border-t border-line-soft px-6 py-4">
          <Button onClick={cancel}>Cancel</Button>
          <button
            ref={confirmRef}
            type="submit"
            disabled={current.kind === 'prompt' && !trimmed}
            className={`inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-[120ms] disabled:bg-stopped ${
              current.danger
                ? 'bg-danger text-white hover:bg-danger/85'
                : current.neutral
                  ? 'bg-ink text-surface hover:bg-ink-soft'
                  : 'bg-primary text-white hover:bg-primary-hover'
            }`}
          >
            {current.confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
