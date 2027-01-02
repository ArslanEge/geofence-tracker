import { useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router';
import AuthForm from './AuthForm';
import AppDataProvider from './data/AppDataProvider';
import FeedbackProvider from './feedback/FeedbackProvider';
import AppShell from './layout/AppShell';
import { clearSession, loadSession, saveSession } from './lib/session';
import type { Session } from './lib/session';
import ActivityPage from './pages/ActivityPage';
import AlertsPage from './pages/AlertsPage';
import DashboardPage from './pages/DashboardPage';
import FieldPage from './pages/FieldPage';
import FieldsPage from './pages/FieldsPage';
import HistoryPage from './pages/HistoryPage';
import LiveMapPage from './pages/LiveMapPage';
import MachinePage from './pages/MachinePage';
import MachinesPage from './pages/MachinesPage';
import NotFoundPage from './pages/NotFoundPage';
import ReportsPage from './pages/ReportsPage';
import SimulationPage from './pages/SimulationPage';

// Routes are drawn on the machine's own page now; old /routes links still
// land on the right machine, ready to draw.
function OldRoutesLink() {
  const [params] = useSearchParams();
  const machine = params.get('machine');
  return <Navigate to={machine ? `/machines/${machine}?draw=1` : '/machines'} replace />;
}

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
        <FeedbackProvider>
          <Routes>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="map" element={<LiveMapPage />} />
            <Route path="machines" element={<MachinesPage />} />
            <Route path="machines/:id" element={<MachinePage />} />
            <Route path="routes" element={<OldRoutesLink />} />
            <Route path="simulation" element={<SimulationPage />} />
            <Route path="fields" element={<FieldsPage />} />
            <Route path="fields/:id" element={<FieldPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="activity" element={<ActivityPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          </Routes>
        </FeedbackProvider>
      </AppDataProvider>
    </BrowserRouter>
  );
}
