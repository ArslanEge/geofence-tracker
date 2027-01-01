// Sidebar groups. Pages that need data the backend does not compute yet
// (coverage, alert rules, daily reports, activity log) are added with the
// backend phase that provides it.
export interface NavItem {
  label: string;
  to: string;
  // Match only the exact path (for "/").
  end?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', to: '/', end: true },
      { label: 'Live map', to: '/map' },
    ],
  },
  {
    title: 'Fleet',
    items: [
      { label: 'Machines', to: '/machines' },
      { label: 'Routes', to: '/routes' },
      { label: 'Simulation', to: '/simulation' },
    ],
  },
  { title: 'Fields', items: [{ label: 'Fields', to: '/fields' }] },
  { title: 'Alerts', items: [{ label: 'Alerts', to: '/alerts' }] },
  { title: 'Reports', items: [{ label: 'History and replay', to: '/history' }] },
];
