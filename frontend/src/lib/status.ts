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

// Marker and dot colours (DESIGN.md colors.status).
export const STATUS_COLORS: Record<MachineStatus, string> = {
  working: '#16A34A',
  paused: '#D97706',
  stopped: '#A3ADA1',
  no_signal: '#DC2626',
};

export function machineStatus(device: Device): MachineStatus {
  return device.status;
}

export function countByStatus(devices: Device[]): Record<MachineStatus, number> {
  const counts: Record<MachineStatus, number> = { working: 0, paused: 0, stopped: 0, no_signal: 0 };
  for (const d of devices) counts[machineStatus(d)] += 1;
  return counts;
}
