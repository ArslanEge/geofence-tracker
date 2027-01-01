import { useCallback, useEffect, useState } from 'react';
import AuthForm from './AuthForm';
import MapView from './MapView';
import DevicesPanel from './DevicesPanel';
import GeofencesPanel from './GeofencesPanel';
import AlarmsPanel from './AlarmsPanel';
import { ALARM_COLORS, describeAlarm } from './alarmText';
import TrackPanel from './TrackPanel';
import * as api from './api';
import { connectRealtime } from './realtime';
import type { ConnectionState, ServerEvent } from './realtime';
import type {
  Alarm,
  Device,
  Geofence,
  GeoJSONLineString,
  GeoJSONPolygon,
  SimAction,
  Track,
} from './types';

const TOKEN_STORAGE_KEY = 'geofence_tracker_token';
// How many alarms the sidebar keeps, and how long a new one is shown on the map.
const MAX_ALARMS = 50;
const ALARM_TOAST_MS = 6000;

const CONNECTION_LABELS: Record<ConnectionState, { text: string; color: string }> = {
  connecting: { text: 'Connecting...', color: '#d97706' },
  live: { text: 'Live', color: '#16a34a' },
  reconnecting: { text: 'Reconnecting...', color: '#dc2626' },
};

// Inserts the device, or replaces it if it is already in the list.
function upsert(devices: Device[], device: Device): Device[] {
  return devices.some((d) => d.id === device.id)
    ? devices.map((d) => (d.id === device.id ? device : d))
    : [device, ...devices];
}

function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [devices, setDevices] = useState<Device[]>([]);
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [latestAlarm, setLatestAlarm] = useState<Alarm | null>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setDevices([]);
    setGeofences([]);
    setAlarms([]);
    setTrack(null);
    setSelectedDeviceId(null);
  }, []);

  // Shows an API error; an expired or invalid token sends the user back to
  // the sign-in form instead.
  const handleError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof api.ApiError && err.status === 401) {
        handleLogout();
        return;
      }
      setError(err instanceof Error ? err.message : fallback);
    },
    [handleLogout],
  );

  const loadDevices = useCallback(() => {
    if (!token) return;
    api
      .listDevices(token)
      .then(setDevices)
      .catch((err) => handleError(err, 'Could not load devices'));
  }, [token, handleError]);

  const loadAlarms = useCallback(() => {
    if (!token) return;
    api
      .listAlarms(token, MAX_ALARMS)
      .then(setAlarms)
      .catch((err) => handleError(err, 'Could not load alarms'));
  }, [token, handleError]);

  // Load the user's devices, geofences and alarms once we have a token.
  useEffect(() => {
    if (!token) return;
    loadDevices();
    loadAlarms();
    api
      .listGeofences(token)
      .then(setGeofences)
      .catch((err) => handleError(err, 'Could not load geofences'));
  }, [token, loadDevices, loadAlarms, handleError]);

  // Hide the on-map alarm notice a few seconds after it appears.
  useEffect(() => {
    if (!latestAlarm) return;
    const timer = window.setTimeout(() => setLatestAlarm(null), ALARM_TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [latestAlarm]);

  // Live updates over WebSocket while signed in.
  useEffect(() => {
    if (!token) return;

    function handleEvent(event: ServerEvent) {
      switch (event.type) {
        case 'ready':
          // (Re)connected: reload once to catch anything missed while offline.
          loadDevices();
          loadAlarms();
          break;
        case 'position': {
          const { device_id, lat, lon, timestamp } = event.data;
          setDevices((prev) =>
            prev.map((d) =>
              d.id === device_id ? { ...d, last_lat: lat, last_lon: lon, last_seen_at: timestamp } : d,
            ),
          );
          break;
        }
        case 'device_updated':
          setDevices((prev) => upsert(prev, event.data));
          break;
        case 'device_deleted': {
          const { device_id } = event.data;
          setDevices((prev) => prev.filter((d) => d.id !== device_id));
          // The database deletes the device's alarms and history with it.
          setAlarms((prev) => prev.filter((a) => a.device_id !== device_id));
          setTrack((prev) => (prev?.device_id === device_id ? null : prev));
          break;
        }
        case 'alarm': {
          const alarm = event.data;
          setAlarms((prev) =>
            [alarm, ...prev.filter((a) => a.id !== alarm.id)].slice(0, MAX_ALARMS),
          );
          setLatestAlarm(alarm);
          break;
        }
      }
    }

    // The returned close function doubles as this effect's cleanup.
    return connectRealtime(token, {
      onEvent: handleEvent,
      onStateChange: setConnection,
      onAuthFailed: handleLogout,
    });
  }, [token, loadDevices, loadAlarms, handleLogout]);

  function handleAuthenticated(newToken: string) {
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setError(null);
  }

  function replaceDevice(updated: Device) {
    setDevices((prev) => upsert(prev, updated));
  }

  async function handlePolygonDrawn(area: GeoJSONPolygon) {
    if (!token) return;

    const name = window.prompt('Name this geofence:');
    if (!name) return;

    try {
      const geofence = await api.createGeofence(token, name, area);
      setGeofences((prev) => [geofence, ...prev]);
      setError(null);
    } catch (err) {
      handleError(err, 'Could not save geofence');
    }
  }

  async function handleRouteDrawn(route: GeoJSONLineString) {
    if (!token) return;
    if (!selectedDeviceId) {
      setError('Select a device in the list first, then draw its route.');
      return;
    }

    try {
      replaceDevice(await api.setDeviceRoute(token, selectedDeviceId, route));
      setError(null);
    } catch (err) {
      handleError(err, 'Could not save route');
    }
  }

  async function handleSimulation(id: string, action: SimAction) {
    if (!token) return;
    try {
      replaceDevice(await api.controlSimulation(token, id, action));
      setError(null);
    } catch (err) {
      handleError(err, 'Could not change the simulation');
      // The backend may have saved the change even if the simulator could
      // not be reached (502), so reload to show the real state.
      loadDevices();
    }
  }

  async function handleShowTrack(deviceId: string, from: Date, to: Date) {
    if (!token) return;
    setTrackLoading(true);
    try {
      setTrack(await api.getTrack(token, deviceId, from, to));
      setError(null);
    } catch (err) {
      handleError(err, 'Could not load history');
    } finally {
      setTrackLoading(false);
    }
  }

  // Deleting a geofence also deletes its alarms in the database.
  function handleGeofencesChange(next: Geofence[]) {
    setGeofences(next);
    setAlarms((prev) => prev.filter((a) => next.some((g) => g.id === a.geofence_id)));
  }

  if (!token) {
    return <AuthForm onAuthenticated={handleAuthenticated} />;
  }

  const selectedDevice = devices.find((d) => d.id === selectedDeviceId) ?? null;

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif' }}>
      <div
        style={{
          width: 320,
          flexShrink: 0,
          padding: 16,
          overflowY: 'auto',
          borderRight: '1px solid #e5e7eb',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: 18, margin: 0 }}>GeoFence Tracker</h2>
          <button onClick={handleLogout}>Log out</button>
        </div>
        <div style={{ fontSize: 12, color: CONNECTION_LABELS[connection].color, marginTop: 4 }}>
          ● {CONNECTION_LABELS[connection].text}
        </div>
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <DevicesPanel
          token={token}
          devices={devices}
          selectedDeviceId={selectedDeviceId}
          onSelect={setSelectedDeviceId}
          onDevicesChange={setDevices}
          onSimulation={handleSimulation}
        />
        <hr style={{ margin: '16px 0' }} />
        <TrackPanel
          device={selectedDevice}
          track={track}
          loading={trackLoading}
          onShow={handleShowTrack}
          onClear={() => setTrack(null)}
        />
        <hr style={{ margin: '16px 0' }} />
        <AlarmsPanel alarms={alarms} onSelectDevice={setSelectedDeviceId} />
        <hr style={{ margin: '16px 0' }} />
        <GeofencesPanel token={token} geofences={geofences} onGeofencesChange={handleGeofencesChange} />
      </div>
      <div style={{ flex: 1, position: 'relative' }}>
        <MapView
          geofences={geofences}
          devices={devices}
          selectedDeviceId={selectedDeviceId}
          track={track?.points ?? null}
          onPolygonDrawn={handlePolygonDrawn}
          onRouteDrawn={handleRouteDrawn}
        />
        {latestAlarm && (
          <div
            role="alert"
            style={{
              position: 'absolute',
              top: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '10px 16px',
              borderRadius: 8,
              background: '#ffffff',
              borderLeft: `6px solid ${ALARM_COLORS[latestAlarm.kind]}`,
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
              fontSize: 14,
            }}
          >
            {describeAlarm(latestAlarm)}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
