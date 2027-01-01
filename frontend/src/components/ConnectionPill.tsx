import type { ConnectionState } from '../lib/realtime';

const STATES: Record<ConnectionState, { label: string; pill: string; dot: string; pulse: boolean }> = {
  live: { label: 'Live', pill: 'bg-primary-soft text-on-primary-soft', dot: 'bg-working', pulse: true },
  connecting: {
    label: 'Connecting',
    pill: 'bg-paused-soft text-paused-text',
    dot: 'bg-paused',
    pulse: false,
  },
  reconnecting: {
    label: 'Reconnecting',
    pill: 'bg-danger-soft text-danger-text',
    dot: 'bg-danger',
    pulse: false,
  },
};

// Shows whether live updates are flowing over the WebSocket.
export default function ConnectionPill({ state }: { state: ConnectionState }) {
  const s = STATES[state];
  return (
    <span
      role="status"
      className={`inline-flex h-8 items-center gap-2 rounded-full px-3 text-[12.5px] font-semibold ${s.pill}`}
    >
      <span className={`size-2 rounded-full ${s.dot} ${s.pulse ? 'animate-live' : ''}`} />
      {s.label}
    </span>
  );
}
