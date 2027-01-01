import { ALARM_COLORS, describeAlarm } from './alarmText';
import type { Alarm } from './types';

interface AlarmsPanelProps {
  alarms: Alarm[];
  onSelectDevice: (deviceId: string) => void;
}

export default function AlarmsPanel({ alarms, onSelectDevice }: AlarmsPanelProps) {
  return (
    <div>
      <h3>Alarms</h3>
      <p style={{ fontSize: 12, color: '#666', margin: '0 0 8px' }}>
        Raised when a device enters or leaves one of your geofences.
      </p>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, maxHeight: 240, overflowY: 'auto' }}>
        {alarms.map((a) => (
          <li
            key={a.id}
            onClick={() => onSelectDevice(a.device_id)}
            title="Select this device"
            style={{
              padding: '6px 8px',
              marginBottom: 4,
              borderRadius: 6,
              cursor: 'pointer',
              borderLeft: `4px solid ${ALARM_COLORS[a.kind]}`,
              background: '#f9fafb',
              fontSize: 13,
            }}
          >
            <div>{describeAlarm(a)}</div>
            <div style={{ fontSize: 11, color: '#888' }}>
              {new Date(a.occurred_at).toLocaleString()}
            </div>
          </li>
        ))}
        {alarms.length === 0 && <li style={{ color: '#888' }}>No alarms yet</li>}
      </ul>
    </div>
  );
}
