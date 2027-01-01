import { API_BASE_URL } from './config';
import type { Alarm, Device } from './types';

// Messages the backend pushes over the WebSocket (see
// backend/internal/realtime for the server side of this protocol).
export interface PositionUpdate {
  device_id: string;
  lat: number;
  lon: number;
  timestamp: string;
  speed_kmh: number | null;
  heading_deg: number | null;
  status: Device['status'];
  route_progress: number | null;
}

export type ServerEvent =
  | { type: 'ready' }
  | { type: 'position'; data: PositionUpdate }
  | { type: 'device_updated'; data: Device }
  | { type: 'device_deleted'; data: { device_id: string } }
  | { type: 'alarm'; data: Alarm }
  | { type: 'alarms_reviewed'; data: { ids: string[]; reviewed_at: string } };

export type ConnectionState = 'connecting' | 'live' | 'reconnecting';

interface RealtimeHandlers {
  onEvent: (event: ServerEvent) => void;
  onStateChange: (state: ConnectionState) => void;
  // Called when the server rejects the token (e.g. it expired).
  onAuthFailed: () => void;
}

// Close code the backend uses for a missing or invalid token.
const CLOSE_POLICY_VIOLATION = 1008;
const FIRST_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 10_000;

// Builds the WebSocket URL from API_BASE_URL, which is either a path on
// this origin ("/api", proxied by Vite) or an absolute URL.
function websocketURL(): string {
  const url = new URL(API_BASE_URL, window.location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = url.pathname.replace(/\/$/, '') + '/ws';
  return url.toString();
}

// connectRealtime opens the live-update connection and keeps it open: when
// it drops, it reconnects after 1s, 2s, 4s ... up to 10s. It returns a
// function that closes the connection for good.
export function connectRealtime(token: string, handlers: RealtimeHandlers): () => void {
  let socket: WebSocket | null = null;
  let retryTimer: number | undefined;
  let retryDelay = FIRST_RETRY_DELAY_MS;
  let stopped = false;

  function open() {
    socket = new WebSocket(websocketURL());

    // A browser can't put the token in a header, so it is the first message.
    socket.onopen = () => socket?.send(JSON.stringify({ type: 'auth', token }));

    socket.onmessage = (message) => {
      let event: ServerEvent;
      try {
        event = JSON.parse(message.data);
      } catch {
        return;
      }
      if (event.type === 'ready') {
        retryDelay = FIRST_RETRY_DELAY_MS;
        handlers.onStateChange('live');
      }
      handlers.onEvent(event);
    };

    socket.onclose = (closeEvent) => {
      socket = null;
      if (stopped) return;
      if (closeEvent.code === CLOSE_POLICY_VIOLATION) {
        handlers.onAuthFailed();
        return;
      }
      handlers.onStateChange('reconnecting');
      retryTimer = window.setTimeout(open, retryDelay);
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY_MS);
    };
  }

  handlers.onStateChange('connecting');
  open();

  return () => {
    stopped = true;
    window.clearTimeout(retryTimer);
    socket?.close();
  };
}
