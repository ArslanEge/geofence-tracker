import { NavLink } from 'react-router';
import { Logo, LogoMark } from '../components/Logo';
import { SidebarIcon } from '../components/icons';
import AccountMenu from './AccountMenu';
import { NAV_GROUPS } from './navigation';

interface SidebarProps {
  // Only the icons are shown (desktop, when the user folds the sidebar).
  collapsed?: boolean;
  // Shows the fold button; left out in the mobile drawer.
  onToggle?: () => void;
  // Called after a link is followed, so the mobile drawer can close.
  onNavigate?: () => void;
}

export default function Sidebar({ collapsed = false, onToggle, onNavigate }: SidebarProps) {
  const toggle = onToggle && (
    <button
      type="button"
      onClick={onToggle}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      className="flex size-8 shrink-0 items-center justify-center rounded-md text-sidebar-label transition-colors duration-[120ms] hover:bg-sidebar-divider hover:text-white"
    >
      <SidebarIcon />
    </button>
  );

  return (
    <div
      className={`flex h-full flex-col gap-6 overflow-x-hidden overflow-y-auto bg-sidebar py-5 text-sidebar-text ${
        collapsed ? 'px-2.5' : 'px-3.5'
      }`}
    >
      {collapsed ? (
        <div className="flex flex-col items-center gap-3">
          <LogoMark variant="dark" />
          {toggle}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 pl-2">
          <Logo variant="dark" />
          {toggle}
        </div>
      )}

      <nav aria-label="Main" className="flex flex-col gap-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-0.5">
            {collapsed ? (
              <span aria-hidden="true" className="mx-2 mb-1 border-t border-sidebar-divider first:hidden" />
            ) : (
              <span className="px-3 pb-1 text-xs font-medium text-sidebar-label">{group.title}</span>
            )}
            {group.items.map(({ to, end, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                title={collapsed ? label : undefined}
                aria-label={collapsed ? label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md py-2 text-sm no-underline transition-colors duration-[120ms] ${
                    collapsed ? 'justify-center px-0' : 'px-3'
                  } ${
                    isActive
                      ? 'bg-sidebar-active font-semibold text-white'
                      : 'text-sidebar-text hover:bg-sidebar-divider hover:text-white'
                  }`
                }
              >
                <Icon className="shrink-0" />
                {!collapsed && label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="mt-auto border-t border-sidebar-divider pt-3">
        <AccountMenu collapsed={collapsed} />
      </div>
    </div>
  );
}
