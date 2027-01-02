import type { ComponentType, SVGProps } from 'react';
import {
  ActivityIcon,
  BellIcon,
  ClockIcon,
  DashboardIcon,
  MachineIcon,
  MapIcon,
  PlayIcon,
  PolygonIcon,
  ReportIcon,
  } from '../components/icons';

// Sidebar groups. A field's coverage, rules and visits live on its own
// page (/fields/:id), reached from the Fields list.
export interface NavItem {
  label: string;
  to: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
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
      { label: 'Dashboard', to: '/', end: true, icon: DashboardIcon },
      { label: 'Live map', to: '/map', icon: MapIcon },
    ],
  },
  {
    title: 'Fleet',
    items: [
      { label: 'Machines', to: '/machines', icon: MachineIcon },
      { label: 'Simulation', to: '/simulation', icon: PlayIcon },
    ],
  },
  { title: 'Fields', items: [{ label: 'Fields', to: '/fields', icon: PolygonIcon }] },
  { title: 'Alerts', items: [{ label: 'Alerts', to: '/alerts', icon: BellIcon }] },
  {
    title: 'Reports',
    items: [
      { label: 'Daily report', to: '/reports', icon: ReportIcon },
      { label: 'History and replay', to: '/history', icon: ClockIcon },
      { label: 'Activity log', to: '/activity', icon: ActivityIcon },
    ],
  },
];
