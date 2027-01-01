import type { Alarm } from './types';

export const ALARM_COLORS = { enter: '#16a34a', exit: '#dc2626' } as const;

// e.g. "Tractor 1 entered Field A"
export function describeAlarm(alarm: Alarm): string {
  const verb = alarm.kind === 'enter' ? 'entered' : 'left';
  return `${alarm.device_name} ${verb} ${alarm.geofence_name}`;
}
