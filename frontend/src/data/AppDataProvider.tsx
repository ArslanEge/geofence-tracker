import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import * as api from '../lib/api';
import { connectRealtime } from '../lib/realtime';
import type { ConnectionState, ServerEvent } from '../lib/realtime';
import type {
  Alarm,
  Device,
  FieldRules,
  Geofence,
  GeoJSONLineString,
  GeoJSONPolygon,
  MachineChanges,
  SimAction,
} from '../lib/types';
import { AppDataContext } from './context';
import type { AppData } from './context';

// The API returns at most this many alerts per request.
const ALARM_LIMIT = 200;
const ALARM_TOAST_MS = 6000;

// Inserts the device, or replaces it if it is already in the list.
function upsert(devices: Device[], device: Device): Device[] {
  return devices.some((d) => d.id === device.id)
    ? devices.map((d) => (d.id === device.id ? device : d))
    : [device, ...devices];
}

interface AppDataProviderProps {
  token: string;
  email: string | null;
  onLogout: () => void;
  children: ReactNode;
}

export default function AppDataProvider({ token, email, onLogout, children }: AppDataProviderProps) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [alarmsTruncated, setAlarmsTruncated] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [latestAlarm, setLatestAlarm] = useState<Alarm | null>(null);

  // Shows an API error; an expired or invalid token signs the user out.
  const handleError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof api.ApiError && err.status === 401) {
        onLogout();
        return;
      }
      setError(err instanceof Error ? err.message : fallback);
    },
    [onLogout],
  );

  const loadDevices = useCallback(
    () =>
      api
        .listDevices(token)
        .then(setDevices)
        .catch((err) => handleError(err, 'Could not load machines.')),
    [token, handleError],
  );

  const loadAlarms = useCallback(
    () =>
      api
        .listAlarms(token, ALARM_LIMIT)
        .then((list) => {
          setAlarms(list);
          setAlarmsTruncated(list.length >= ALARM_LIMIT);
        })
        .catch((err) => handleError(err, 'Could not load alerts.')),
    [token, handleError],
  );

  const loadGeofences = useCallback(
    () =>
      api
        .listGeofences(token)
        .then(setGeofences)
        .catch((err) => handleError(err, 'Could not load fields.')),
    [token, handleError],
  );

  useEffect(() => {
    Promise.all([loadDevices(), loadAlarms(), loadGeofences()]).then(() => setLoaded(true));
  }, [loadDevices, loadAlarms, loadGeofences]);

  // Hide the alert toast a few seconds after it appears.
  useEffect(() => {
    if (!latestAlarm) return;
    const timer = window.setTimeout(() => setLatestAlarm(null), ALARM_TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [latestAlarm]);

  // Live updates over WebSocket.
  useEffect(() => {
    function handleEvent(event: ServerEvent) {
      switch (event.type) {
        case 'ready':
          // (Re)connected: reload once to catch anything missed while offline.
          loadDevices();
          loadAlarms();
          break;
        case 'position': {
          const p = event.data;
          setDevices((prev) =>
            prev.map((d) =>
              d.id === p.device_id
                ? {
                    ...d,
                    last_lat: p.lat,
                    last_lon: p.lon,
                    last_seen_at: p.timestamp,
                    last_speed_kmh: p.speed_kmh,
                    last_heading_deg: p.heading_deg,
                    status: p.status,
                    route_progress: p.route_progress,
                  }
                : d,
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
          // The database deletes the machine's alerts and history with it.
          setAlarms((prev) => prev.filter((a) => a.device_id !== device_id));
          break;
        }
        case 'alarm': {
          const alarm = event.data;
          setAlarms((prev) => [alarm, ...prev.filter((a) => a.id !== alarm.id)]);
          // Only broken rules pop up; entering and leaving fields happen all
          // the time and stay in the alert lists.
          if (alarm.kind !== 'enter' && alarm.kind !== 'exit') setLatestAlarm(alarm);
          break;
        }
      }
    }

    // The returned close function doubles as this effect's cleanup.
    return connectRealtime(token, {
      onEvent: handleEvent,
      onStateChange: setConnection,
      onAuthFailed: onLogout,
    });
  }, [token, loadDevices, loadAlarms, onLogout]);

  const createDevice = useCallback(
    async (name: string) => {
      try {
        const device = await api.createDevice(token, name);
        setDevices((prev) => upsert(prev, device));
        setError(null);
        return device;
      } catch (err) {
        handleError(err, 'Could not add the machine.');
        return null;
      }
    },
    [token, handleError],
  );

  const deleteDevice = useCallback(
    async (id: string) => {
      try {
        await api.deleteDevice(token, id);
        setDevices((prev) => prev.filter((d) => d.id !== id));
        setAlarms((prev) => prev.filter((a) => a.device_id !== id));
        setError(null);
        return true;
      } catch (err) {
        handleError(err, 'Could not delete the machine.');
        return false;
      }
    },
    [token, handleError],
  );

  const setRoute = useCallback(
    async (id: string, route: GeoJSONLineString) => {
      try {
        const device = await api.setDeviceRoute(token, id, route);
        setDevices((prev) => upsert(prev, device));
        setError(null);
        return true;
      } catch (err) {
        handleError(err, 'Could not save the route.');
        return false;
      }
    },
    [token, handleError],
  );

  const simulate = useCallback(
    async (id: string, action: SimAction) => {
      try {
        const device = await api.controlSimulation(token, id, action);
        setDevices((prev) => upsert(prev, device));
        setError(null);
        return true;
      } catch (err) {
        handleError(err, 'Could not change the simulation.');
        // The backend may have saved the change even if the simulator could
        // not be reached (502), so reload to show the real state.
        loadDevices();
        return false;
      }
    },
    [token, handleError, loadDevices],
  );

  const createGeofence = useCallback(
    async (name: string, area: GeoJSONPolygon) => {
      try {
        const geofence = await api.createGeofence(token, name, area);
        setGeofences((prev) => [geofence, ...prev]);
        setError(null);
        return geofence;
      } catch (err) {
        handleError(err, 'Could not save the field.');
        return null;
      }
    },
    [token, handleError],
  );

  const deleteGeofence = useCallback(
    async (id: string) => {
      try {
        await api.deleteGeofence(token, id);
        setGeofences((prev) => prev.filter((g) => g.id !== id));
        // Deleting a field also deletes its alerts in the database.
        setAlarms((prev) => prev.filter((a) => a.geofence_id !== id));
        setError(null);
        return true;
      } catch (err) {
        handleError(err, 'Could not delete the field.');
        return false;
      }
    },
    [token, handleError],
  );

  const loadTrack = useCallback(
    async (deviceId: string, from: Date, to: Date) => {
      try {
        const track = await api.getTrack(token, deviceId, from, to);
        setError(null);
        return track;
      } catch (err) {
        handleError(err, 'Could not load the history.');
        return null;
      }
    },
    [token, handleError],
  );

  const updateDevice = useCallback(
    async (id: string, changes: MachineChanges) => {
      try {
        const device = await api.updateDevice(token, id, changes);
        setDevices((prev) => upsert(prev, device));
        setError(null);
        return device;
      } catch (err) {
        handleError(err, 'Could not save the machine.');
        return null;
      }
    },
    [token, handleError],
  );

  const setFieldRules = useCallback(
    async (id: string, rules: FieldRules) => {
      try {
        const field = await api.setFieldRules(token, id, rules);
        setGeofences((prev) => prev.map((g) => (g.id === field.id ? field : g)));
        setError(null);
        return field;
      } catch (err) {
        handleError(err, 'Could not save the rules.');
        return null;
      }
    },
    [token, handleError],
  );

  const value = useMemo<AppData>(
    () => ({
      token,
      email,
      devices,
      geofences,
      alarms,
      alarmsTruncated,
      loaded,
      connection,
      error,
      latestAlarm,
      clearError: () => setError(null),
      dismissLatestAlarm: () => setLatestAlarm(null),
      logout: onLogout,
      createDevice,
      deleteDevice,
      setRoute,
      simulate,
      createGeofence,
      deleteGeofence,
      loadTrack,
      updateDevice,
      setFieldRules,
      reportError: handleError,
    }),
    [
      token,
      email,
      devices,
      geofences,
      alarms,
      alarmsTruncated,
      loaded,
      connection,
      error,
      latestAlarm,
      onLogout,
      createDevice,
      deleteDevice,
      setRoute,
      simulate,
      createGeofence,
      deleteGeofence,
      loadTrack,
      updateDevice,
      setFieldRules,
      handleError,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}
