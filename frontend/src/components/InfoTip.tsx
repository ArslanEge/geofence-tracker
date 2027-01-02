import { useId } from 'react';
import type { ReactNode } from 'react';

interface InfoTipProps {
  // What the (i) explains, read out by screen readers.
  label: string;
  children: ReactNode;
  // Which way the bubble opens from the icon.
  align?: 'left' | 'right';
}

// A small (i) that shows a short explanation on hover or keyboard focus.
export default function InfoTip({ label, children, align = 'right' }: InfoTipProps) {
  const id = useId();
  return (
    <span className="group relative inline-flex align-middle">
      <button
        type="button"
        aria-label={`About ${label}`}
        aria-describedby={id}
        className="inline-flex size-4 items-center justify-center rounded-full text-muted hover:text-ink focus-visible:text-ink"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 7.5v.01" strokeLinecap="round" />
        </svg>
      </button>
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none invisible absolute top-full z-20 mt-1.5 w-60 rounded-md border border-line bg-surface px-3 py-2 text-left text-[12.5px] leading-snug font-normal whitespace-normal text-ink-soft opacity-0 shadow-[0_8px_24px_rgba(15,42,27,0.14)] transition-opacity duration-[120ms] group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${
          align === 'right' ? 'right-0' : 'left-0'
        }`}
      >
        {children}
      </span>
    </span>
  );
}
