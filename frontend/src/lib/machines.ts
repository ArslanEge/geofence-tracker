import type { MachineKind } from './types';

export const MACHINE_KINDS: MachineKind[] = ['tractor', 'harvester', 'sprayer', 'seeder', 'mower', 'drone', 'other'];

export const KIND_LABELS: Record<MachineKind, string> = {
  tractor: 'Tractor',
  harvester: 'Harvester',
  sprayer: 'Sprayer',
  seeder: 'Seeder',
  mower: 'Mower',
  drone: 'Drone',
  other: 'Other',
};

// Limits the backend accepts for the working width.
export const MIN_WIDTH_M = 0.5;
export const MAX_WIDTH_M = 60;

// Limits the backend accepts for the simulation speed.
export const MIN_SPEED_KMH = 1;
export const MAX_SPEED_KMH = 120;

// A sensible simulation speed for each kind, offered when the kind changes.
// The backend gives existing machines the same values.
export const DEFAULT_SPEEDS: Record<MachineKind, number> = {
  tractor: 12,
  harvester: 8,
  sprayer: 14,
  seeder: 10,
  mower: 9,
  drone: 35,
  other: 15,
};
