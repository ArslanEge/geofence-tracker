import type { Alarm, AlarmKind } from './types';

export const ALERT_COLORS: Record<AlarmKind, string> = {
  enter: '#16A34A',
  exit: '#D97706',
  speed: '#DC2626',
  max_stay: '#DC2626',
  no_signal: '#DC2626',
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
      return `has not reported for ${value} s.`;
  }
}

// "Harvester 2 entered Orchard."
export function describeAlert(alarm: Alarm): string {
  return `${alarm.device_name} ${describeAlertAction(alarm)}`;
}
