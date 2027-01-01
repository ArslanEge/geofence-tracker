// The signed-in session lives in localStorage so a reload keeps the user
// signed in. The email is what the user typed on the sign-in form; the
// backend token does not carry it.
const TOKEN_KEY = 'geofence_tracker_token';
const EMAIL_KEY = 'geofence_tracker_email';

export interface Session {
  token: string;
  email: string | null;
}

export function loadSession(): Session | null {
  const token = localStorage.getItem(TOKEN_KEY);
  return token ? { token, email: localStorage.getItem(EMAIL_KEY) } : null;
}

export function saveSession(session: Session): void {
  localStorage.setItem(TOKEN_KEY, session.token);
  if (session.email) localStorage.setItem(EMAIL_KEY, session.email);
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EMAIL_KEY);
}
