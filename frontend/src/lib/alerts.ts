import { formatDuration } from './format';
import type { Alarm, AlarmKind } from './types';

// CSS variables, so they follow the theme.
export const ALERT_COLORS: Record<AlarmKind, string> = {
  enter: 'var(--color-working)',
  exit: 'var(--color-paused)',
  speed: 'var(--color-danger)',
  max_stay: 'var(--color-danger)',
  no_signal: 'var(--color-danger)',
};

// Text on the pale tint of the alert colour.
export const ALERT_TEXT_COLORS: Record<AlarmKind, string> = {
  enter: 'var(--color-on-primary-soft)',
  exit: 'var(--color-paused-text)',
  speed: 'var(--color-danger-text)',
  max_stay: 'var(--color-danger-text)',
  no_signal: 'var(--color-danger-text)',
};

export const ALERT_LABELS: Record<AlarmKind, string> = {
  enter: 'Entered',
  exit: 'Left',
  speed: 'Speed',
  max_stay: 'Stayed too long',
  no_signal: 'No signal',
};

// What happened, without the machine's name: "entered Orchard."
export function describeAlertAction(alarm: Alarm): string {
  const field = alarm.geofence_name ?? 'a field';
  const value = alarm.value === null ? null : Math.round(alarm.value);
  switch (alarm.kind) {
    case 'enter':
      return `entered ${field}.`;
    case 'exit':
      return `left ${field}.`;
    case 'speed':
      return `went ${value} km/h in ${field}, over its speed limit.`;
    case 'max_stay':
      return `has been in ${field} for ${value} min, longer than allowed.`;
    case 'no_signal':
      // Seconds under a minute, else "28 min" / "1 h 5 min".
      return `has not reported for ${value !== null && value >= 60 ? formatDuration(value) : `${value} s`}.`;
  }
}

// "Harvester 2 entered Orchard."
export function describeAlert(alarm: Alarm): string {
  return `${alarm.device_name} ${describeAlertAction(alarm)}`;
}
