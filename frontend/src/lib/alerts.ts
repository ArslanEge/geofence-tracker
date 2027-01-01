import type { Alarm, AlarmKind } from './types';

export const ALERT_COLORS: Record<AlarmKind, string> = {
  enter: '#16A34A',
  exit: '#D97706',
};

export const ALERT_LABELS: Record<AlarmKind, string> = {
  enter: 'Entered',
  exit: 'Left',
};

// "Harvester 2 entered Orchard."
export function describeAlert(alarm: Alarm): string {
  const verb = alarm.kind === 'enter' ? 'entered' : 'left';
  return `${alarm.device_name} ${verb} ${alarm.geofence_name}.`;
}
