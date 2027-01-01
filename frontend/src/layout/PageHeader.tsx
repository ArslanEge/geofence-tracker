import type { ReactNode } from 'react';
import ConnectionPill from '../components/ConnectionPill';
import { useAppData } from '../data/context';

interface PageHeaderProps {
  title: string;
  // One sentence about the current state, built from real data.
  summary?: ReactNode;
  // The page's controls; at most one primary button.
  actions?: ReactNode;
}

export default function PageHeader({ title, summary, actions }: PageHeaderProps) {
  const { connection } = useAppData();

  return (
    <header className="flex flex-wrap items-center gap-3.5 border-b border-line bg-surface px-5 py-4 lg:px-7">
      <div className="min-w-[220px] flex-1">
        <h1 className="m-0 text-[22px] leading-tight font-bold tracking-[-0.01em]">{title}</h1>
        {summary && <p className="m-0 mt-0.5 text-[13.5px] text-muted">{summary}</p>}
      </div>
      <ConnectionPill state={connection} />
      {actions}
    </header>
  );
}
