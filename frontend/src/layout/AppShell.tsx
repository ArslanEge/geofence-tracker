import { useState } from 'react';
import { Outlet } from 'react-router';
import AlertToast from '../components/AlertToast';
import ToastHost from '../feedback/ToastHost';
import { CloseIcon, MenuIcon } from '../components/icons';
import { Logo } from '../components/Logo';
import Sidebar from './Sidebar';

const COLLAPSED_KEY = 'geofence_sidebar_collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

// Fixed sidebar on large screens, which folds down to its icons; a top bar
// with a drawer below 1024 px.
export default function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
    } catch {
      // Storage can be unavailable (private mode); the choice then lasts
      // until the page is reloaded.
    }
  }

  return (
    <div className="flex min-h-full">
      <aside
        className={`sticky top-0 z-30 hidden h-screen shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-[264px] max-w-[85vw]">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
          <button
            type="button"
            aria-label="Close menu"
            className="flex-1 bg-scrim"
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

        <main className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </main>
      </div>

      <ToastHost />
      <AlertToast />
    </div>
  );
}
