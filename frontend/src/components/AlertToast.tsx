import { useAppData } from '../data/context';
import { ALERT_COLORS, describeAlert } from '../lib/alerts';
import { formatTime } from '../lib/format';
import { CloseIcon } from './icons';

// A new live alert, shown for a few seconds at the bottom right of any page.
export default function AlertToast() {
  const { latestAlarm, dismissLatestAlarm } = useAppData();
  if (!latestAlarm) return null;

  return (
    <div
      role="alert"
      key={latestAlarm.id}
      className="animate-slide-in fixed right-4 bottom-4 z-50 flex max-w-sm items-start gap-3 rounded-lg border border-line bg-surface py-3 pr-3 pl-4 shadow-[0_8px_24px_rgba(15,42,27,0.12)]"
    >
      <span
        aria-hidden="true"
        className="mt-[7px] size-2 shrink-0 rounded-full"
        style={{ background: ALERT_COLORS[latestAlarm.kind] }}
      />
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm font-semibold">{describeAlert(latestAlarm)}</p>
        <p className="m-0 text-[12.5px] text-muted">{formatTime(latestAlarm.occurred_at)}</p>
      </div>
      <button
        type="button"
        onClick={dismissLatestAlarm}
        aria-label="Dismiss alert"
        className="rounded-sm p-1 text-muted hover:bg-line-soft hover:text-ink"
      >
        <CloseIcon />
      </button>
    </div>
  );
}
