import type { ReactNode } from 'react';

interface CardProps {
  title?: ReactNode;
  // Links or controls on the right of the title row.
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  // Set false when the body draws to the card edges (maps, tables).
  padded?: boolean;
}

export default function Card({ title, actions, children, className = '', padded = true }: CardProps) {
  return (
    <section
      className={`flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          {title && <h2 className="m-0 text-base font-bold">{title}</h2>}
          {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
      )}
      <div className={`flex min-h-0 flex-1 flex-col ${padded ? 'px-5 pb-5' : ''}`}>{children}</div>
    </section>
  );
}
