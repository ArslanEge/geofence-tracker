import { useCallback, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import AuthForm from './AuthForm';
import AppDataProvider from './data/AppDataProvider';
import AppShell from './layout/AppShell';
import { clearSession, loadSession, saveSession } from './lib/session';
import type { Session } from './lib/session';
import AlertsPage from './pages/AlertsPage';
import DashboardPage from './pages/DashboardPage';
import FieldsPage from './pages/FieldsPage';
import HistoryPage from './pages/HistoryPage';
import LiveMapPage from './pages/LiveMapPage';
import MachinePage from './pages/MachinePage';
import MachinesPage from './pages/MachinesPage';
import NotFoundPage from './pages/NotFoundPage';
import RoutesPage from './pages/RoutesPage';
import SimulationPage from './pages/SimulationPage';

export default function App() {
  const [session, setSession] = useState<Session | null>(loadSession);

  const handleLogout = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  function handleAuthenticated(token: string, email: string) {
    const next = { token, email };
    saveSession(next);
    setSession(next);
  }

  if (!session) {
    return <AuthForm onAuthenticated={handleAuthenticated} />;
  }

  return (
    <BrowserRouter>
      {/* key: a new sign-in starts with fresh data. */}
      <AppDataProvider
        key={session.token}
        token={session.token}
        email={session.email}
        onLogout={handleLogout}
      >
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="map" element={<LiveMapPage />} />
            <Route path="machines" element={<MachinesPage />} />
            <Route path="machines/:id" element={<MachinePage />} />
            <Route path="routes" element={<RoutesPage />} />
            <Route path="simulation" element={<SimulationPage />} />
            <Route path="fields" element={<FieldsPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AppDataProvider>
    </BrowserRouter>
  );
}
