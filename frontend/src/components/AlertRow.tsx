import { Link } from 'react-router';
import { ALERT_COLORS, describeAlert } from '../lib/alerts';
import { formatTime } from '../lib/format';
import type { Alarm } from '../lib/types';

interface AlertRowProps {
  alarm: Alarm;
  // Link the machine name to its page.
  linked?: boolean;
  isNew?: boolean;
}

export default function AlertRow({ alarm, linked = true, isNew = false }: AlertRowProps) {
  return (
    <li
      className={`flex items-start gap-3 border-t border-line-soft py-2.5 first:border-t-0 ${isNew ? 'animate-slide-in' : ''}`}
    >
      <span
        aria-hidden="true"
        className="mt-[7px] size-2 shrink-0 rounded-full"
        style={{ background: ALERT_COLORS[alarm.kind] }}
      />
      <span className="min-w-0 flex-1 text-[13.5px] text-ink">
        {linked ? (
          <Link
            to={`/machines/${alarm.device_id}`}
            className="text-ink no-underline hover:text-primary hover:underline"
          >
            {describeAlert(alarm)}
          </Link>
        ) : (
          describeAlert(alarm)
        )}
      </span>
      <time dateTime={alarm.occurred_at} className="shrink-0 text-[12.5px] text-muted">
        {formatTime(alarm.occurred_at)}
      </time>
    </li>
  );
}
