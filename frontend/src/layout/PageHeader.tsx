import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  // The page's controls; at most one primary button.
  actions?: ReactNode;
}

export default function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <header className="flex min-h-[73px] flex-wrap items-center gap-3.5 border-b border-line bg-surface px-5 py-4 lg:px-7">
      <div className="min-w-[220px] flex-1">
        <h1 className="m-0 text-[22px] leading-tight font-bold tracking-[-0.01em]">{title}</h1>
      </div>
      {actions}
    </header>
  );
}
