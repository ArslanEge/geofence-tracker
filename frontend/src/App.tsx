import { useCallback, useEffect, useState } from 'react';
import AuthForm from './AuthForm';
import MapView from './MapView';
import DevicesPanel from './DevicesPanel';
import GeofencesPanel from './GeofencesPanel';
import * as api from './api';
import type { Device, Geofence, GeoJSONLineString, GeoJSONPolygon, SimAction } from './types';

const TOKEN_STORAGE_KEY = 'geofence_tracker_token';

function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [devices, setDevices] = useState<Device[]>([]);
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setDevices([]);
    setGeofences([]);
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

  // Load the user's devices and geofences once we have a token.
  useEffect(() => {
    if (!token) return;
    loadDevices();
    api
      .listGeofences(token)
      .then(setGeofences)
      .catch((err) => handleError(err, 'Could not load geofences'));
  }, [token, loadDevices, handleError]);

  function handleAuthenticated(newToken: string) {
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setError(null);
  }

  function replaceDevice(updated: Device) {
    setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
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

  if (!token) {
    return <AuthForm onAuthenticated={handleAuthenticated} />;
  }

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
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <DevicesPanel
          token={token}
          devices={devices}
          selectedDeviceId={selectedDeviceId}
          onSelect={setSelectedDeviceId}
          onDevicesChange={setDevices}
          onSimulation={handleSimulation}
          onRefresh={loadDevices}
        />
        <hr style={{ margin: '16px 0' }} />
        <GeofencesPanel token={token} geofences={geofences} onGeofencesChange={setGeofences} />
      </div>
      <div style={{ flex: 1 }}>
        <MapView
          geofences={geofences}
          devices={devices}
          selectedDeviceId={selectedDeviceId}
          onPolygonDrawn={handlePolygonDrawn}
          onRouteDrawn={handleRouteDrawn}
        />
      </div>
    </div>
  );
}

export default App;
