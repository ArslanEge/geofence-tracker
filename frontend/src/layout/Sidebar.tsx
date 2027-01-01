import { NavLink } from 'react-router';
import { Logo } from '../components/Logo';
import { useAppData } from '../data/context';
import { NAV_GROUPS } from './navigation';

interface SidebarProps {
  // Called after a link is followed, so the mobile drawer can close.
  onNavigate?: () => void;
}

function initials(email: string | null): string {
  if (!email) return 'GF';
  const name = email.split('@')[0].replace(/[^a-zA-Z]/g, '');
  return (name.slice(0, 2) || 'GF').toUpperCase();
}

export default function Sidebar({ onNavigate }: SidebarProps) {
  const { email, logout } = useAppData();

  return (
    <div className="flex h-full flex-col gap-6 bg-sidebar px-3.5 py-5 text-sidebar-text">
      <div className="px-2">
        <Logo variant="dark" />
      </div>

      <nav aria-label="Main" className="flex flex-col gap-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-0.5">
            <span className="px-3 pb-1 text-xs font-medium text-sidebar-label">{group.title}</span>
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm no-underline transition-colors duration-[120ms] ${
                    isActive
                      ? 'bg-sidebar-active font-semibold text-white'
                      : 'text-sidebar-text hover:bg-sidebar-divider hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={`size-1.5 rounded-full ${isActive ? 'bg-sidebar-dot' : 'bg-transparent'}`}
                    />
                    {item.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="mt-auto flex items-center gap-2.5 border-t border-sidebar-divider px-2 pt-3">
        <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-sidebar-active text-[13px] font-bold text-white">
          {initials(email)}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] text-sidebar-meta" title={email ?? undefined}>
          {email ?? 'Signed in'}
        </span>
        <button
          type="button"
          onClick={logout}
          className="rounded-md px-2 py-1 text-[13px] font-semibold text-sidebar-text hover:bg-sidebar-divider hover:text-white"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
