import type { Device, SimStatus } from './types';

// What the UI calls each simulation state.
export type MachineStatus = 'working' | 'paused' | 'stopped';

export const STATUS_ORDER: MachineStatus[] = ['working', 'paused', 'stopped'];

export const STATUS_LABELS: Record<MachineStatus, string> = {
  working: 'Working',
  paused: 'Paused',
  stopped: 'Stopped',
};

// Marker and dot colours (DESIGN.md colors.status).
export const STATUS_COLORS: Record<MachineStatus, string> = {
  working: '#16A34A',
  paused: '#D97706',
  stopped: '#A3ADA1',
};

const FROM_SIM: Record<SimStatus, MachineStatus> = {
  running: 'working',
  paused: 'paused',
  stopped: 'stopped',
};

export function machineStatus(device: Device): MachineStatus {
  return FROM_SIM[device.sim_status];
}

export function countByStatus(devices: Device[]): Record<MachineStatus, number> {
  const counts: Record<MachineStatus, number> = { working: 0, paused: 0, stopped: 0 };
  for (const d of devices) counts[machineStatus(d)] += 1;
  return counts;
}
