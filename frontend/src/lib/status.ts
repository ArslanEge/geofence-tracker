import type { Device } from './types';

// The machine statuses the backend works out (see DeviceStatus).
export type MachineStatus = 'working' | 'paused' | 'stopped' | 'no_signal';

export const STATUS_ORDER: MachineStatus[] = ['working', 'paused', 'stopped', 'no_signal'];

export const STATUS_LABELS: Record<MachineStatus, string> = {
  working: 'Working',
  paused: 'Paused',
  stopped: 'Stopped',
  no_signal: 'No signal',
};

// Dot and bar colours (DESIGN.md colors.status). They are CSS variables,
// so they follow the theme; the map has its own copy in map/mapColors.ts.
export const STATUS_COLORS: Record<MachineStatus, string> = {
  working: 'var(--color-working)',
  paused: 'var(--color-paused)',
  stopped: 'var(--color-stopped)',
  no_signal: 'var(--color-danger)',
};

export function machineStatus(device: Device): MachineStatus {
  return device.status;
}

export function countByStatus(devices: Device[]): Record<MachineStatus, number> {
  const counts: Record<MachineStatus, number> = { working: 0, paused: 0, stopped: 0, no_signal: 0 };
  for (const d of devices) counts[machineStatus(d)] += 1;
  return counts;
}
