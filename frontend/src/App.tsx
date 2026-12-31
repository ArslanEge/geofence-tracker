import { useEffect, useState } from 'react';
import AuthForm from './AuthForm';
import MapView from './MapView';
import DevicesPanel from './DevicesPanel';
import GeofencesPanel from './GeofencesPanel';
import * as api from './api';
import type { Device, Geofence, GeoJSONPolygon } from './types';

const TOKEN_STORAGE_KEY = 'geofence_tracker_token';

function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [devices, setDevices] = useState<Device[]>([]);
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Load the user's devices and geofences once we have a token.
  useEffect(() => {
    if (!token) return;

    api
      .listDevices(token)
      .then(setDevices)
      .catch((err) => setError(err.message));

    api
      .listGeofences(token)
      .then(setGeofences)
      .catch((err) => setError(err.message));
  }, [token]);

  function handleAuthenticated(newToken: string) {
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setDevices([]);
    setGeofences([]);
  }

  async function handlePolygonDrawn(area: GeoJSONPolygon) {
    if (!token) return;

    const name = window.prompt('Name this geofence:');
    if (!name) return;

    try {
      const geofence = await api.createGeofence(token, name, area);
      setGeofences((prev) => [geofence, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save geofence');
    }
  }

  if (!token) {
    return <AuthForm onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif' }}>
      <div
        style={{
          width: 300,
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
        <DevicesPanel token={token} devices={devices} onDevicesChange={setDevices} />
        <hr style={{ margin: '16px 0' }} />
        <GeofencesPanel token={token} geofences={geofences} onGeofencesChange={setGeofences} />
      </div>
      <div style={{ flex: 1 }}>
        <MapView geofences={geofences} onPolygonDrawn={handlePolygonDrawn} />
      </div>
    </div>
  );
}

export default App;
