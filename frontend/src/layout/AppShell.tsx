import { useState } from 'react';
import { Outlet } from 'react-router';
import AlertToast from '../components/AlertToast';
import { CloseIcon, MenuIcon } from '../components/icons';
import { Logo } from '../components/Logo';
import { useAppData } from '../data/context';
import Sidebar from './Sidebar';

// Fixed sidebar on large screens; a top bar with a drawer below 1024 px.
export default function AppShell() {
  const { error, clearError } = useAppData();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-full">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 lg:block">
        <Sidebar />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-[264px] max-w-[85vw]">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
          <button
            type="button"
            aria-label="Close menu"
            className="flex-1 bg-ink/40"
            onClick={() => setMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between bg-sidebar px-4 py-3 lg:hidden">
          <Logo variant="dark" />
          <button
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-md p-2 text-sidebar-text hover:bg-sidebar-divider"
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 border-b border-danger-soft bg-danger-soft px-5 py-2.5 text-[13.5px] text-danger-text lg:px-7"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="rounded-md px-2 py-1 font-semibold hover:bg-white/60"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </main>
      </div>

      <AlertToast />
    </div>
  );
}
