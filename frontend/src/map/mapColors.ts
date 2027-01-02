import type { MachineStatus } from '../lib/status';
import type { Theme } from '../lib/theme';
import type { BaseMapColors } from './baseMap';

// MapLibre paints with plain colour values, not CSS variables, so the map
// keeps its own copy of the theme colours (index.css has the same ones).

// OpenFreeMap base maps: a calm grey one for light, the dark one for dark,
// repainted in the theme's charcoal tones (see baseMap.ts).
export const MAP_STYLES: Record<Theme, string> = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

export interface MapPalette {
  // Repaints the base map to match the theme; null keeps the style's own.
  base: BaseMapColors | null;
  field: string;
  fieldOpacity: number;
  fieldHighlightOpacity: number;
  fieldLine: string;
  fieldLabel: string;
  worked: string;
  route: string;
  track: string;
  // Ring around machine markers and the halo behind labels.
  outline: string;
  label: string;
  status: Record<MachineStatus, string>;
}

export const MAP_PALETTES: Record<Theme, MapPalette> = {
  light: {
    base: null,
    field: '#DCEFD3',
    fieldOpacity: 0.55,
    fieldHighlightOpacity: 0.85,
    fieldLine: '#15803D',
    fieldLabel: '#166534',
    worked: '#4D9E63',
    route: '#D97706',
    track: '#166534',
    outline: '#FFFFFF',
    label: '#14231A',
    status: { working: '#16A34A', paused: '#D97706', stopped: '#A3ADA1', no_signal: '#DC2626' },
  },
  dark: {
    base: { background: '#1c201e', land: '#1f2421', water: '#17211f', building: '#242927', road: '#2c312e', roadCasing: '#343a36', label: '#8a948d' },
    field: '#4ADE80',
    fieldOpacity: 0.14,
    fieldHighlightOpacity: 0.26,
    fieldLine: '#4ADE80',
    fieldLabel: '#BBF7D0',
    worked: '#3F9A5B',
    route: '#F59E0B',
    track: '#4ADE80',
    outline: '#1C201E',
    label: '#EEF1EE',
    status: { working: '#22C55E', paused: '#F59E0B', stopped: '#8B948E', no_signal: '#EF4444' },
  },
};
