import { STATUS_COLORS, STATUS_LABELS } from '../lib/status';
import type { MachineStatus } from '../lib/status';

const PILL_STYLES: Record<MachineStatus, string> = {
  working: 'bg-primary-soft text-on-primary-soft',
  paused: 'bg-paused-soft text-paused-text',
  stopped: 'bg-stopped-soft text-ink-soft',
  no_signal: 'bg-danger-soft text-danger-text',
};

export function StatusDot({ status, size = 8 }: { status: MachineStatus; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, background: STATUS_COLORS[status] }}
    />
  );
}

export default function StatusPill({ status }: { status: MachineStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold whitespace-nowrap ${PILL_STYLES[status]}`}
    >
      <StatusDot status={status} size={7} />
      {STATUS_LABELS[status]}
    </span>
  );
}
