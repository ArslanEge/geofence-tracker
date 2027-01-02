import * as Menu from '@radix-ui/react-dropdown-menu';
import type { ReactNode } from 'react';
import { MoreIcon } from './icons';

export interface MoreMenuItem {
  label: string;
  icon?: ReactNode;
  // Destructive items are tinted red when highlighted.
  danger?: boolean;
  onSelect: () => void;
}

// The "⋯" button at the right of a page header for actions that are rare
// or cannot be undone, so they do not sit there as big buttons. Radix
// handles the keyboard (arrows, Enter, Esc) and focus.
export default function MoreMenu({ label, items }: { label: string; items: MoreMenuItem[] }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={label}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-soft outline-none hover:bg-sunken focus-visible:border-primary data-[state=open]:border-primary data-[state=open]:bg-sunken"
      >
        <MoreIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[180px] rounded-lg border border-line bg-surface p-1 text-ink shadow-[0_12px_32px_rgba(15,42,27,0.16)]"
        >
          {items.map((item) => (
            <Menu.Item
              key={item.label}
              onSelect={item.onSelect}
              // One highlight class per item: two competing bg classes would
              // be settled by CSS order, not by which one is written last.
              className={`flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-[13.5px] text-ink-soft outline-none select-none ${
                item.danger
                  ? 'data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger-text'
                  : 'data-[highlighted]:bg-sunken data-[highlighted]:text-ink'
              }`}
            >
              {item.icon}
              {item.label}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
