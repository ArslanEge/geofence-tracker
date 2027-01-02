import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppData } from '../data/context';
import SettingsDialog from './SettingsDialog';

function initials(email: string | null): string {
  if (!email) return 'GF';
  const name = email.split('@')[0].replace(/[^a-zA-Z]/g, '');
  return (name.slice(0, 2) || 'GF').toUpperCase();
}

interface AccountMenuProps {
  // Only the avatar is shown.
  collapsed?: boolean;
}

// The signed-in account at the bottom of the sidebar. Clicking it opens
// Settings: the theme and Sign out.
export default function AccountMenu({ collapsed = false }: AccountMenuProps) {
  const { email } = useAppData();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={email ? `Settings, signed in as ${email}` : 'Settings'}
        title={collapsed ? (email ?? undefined) : 'Settings'}
        onClick={() => setOpen(true)}
        className={`flex w-full items-center gap-2.5 rounded-md p-1.5 text-left transition-colors duration-[120ms] hover:bg-sidebar-divider ${
          open ? 'bg-sidebar-divider' : ''
        } ${collapsed ? 'justify-center' : ''}`}
      >
        <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-sidebar-active text-[13px] font-bold text-white">
          {initials(email)}
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1 truncate text-[13px] text-sidebar-meta">{email ?? 'Signed in'}</span>
        )}
      </button>
      {/* Rendered at the end of <body>, so the sidebar's layer can't hide it. */}
      {open && createPortal(<SettingsDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
