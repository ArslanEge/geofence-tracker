import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

// What an empty list says: what belongs here and the next step.
export default function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-dashed border-line bg-sunken px-5 py-6">
      <p className="m-0 font-semibold">{title}</p>
      {children && <p className="m-0 max-w-[60ch] text-[13.5px] text-muted">{children}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
