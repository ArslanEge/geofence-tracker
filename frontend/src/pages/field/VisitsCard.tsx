import { useState } from 'react';
import { Link } from 'react-router';
import Card from '../../components/Card';
import { formatDayLabel, formatDuration, formatTime, isSameDay } from '../../lib/format';
import type { Visit } from '../../lib/types';

function when(value: string, day: Date): string {
  const date = new Date(value);
  return isSameDay(date, day) ? formatTime(date) : `${formatDayLabel(date)} ${formatTime(date)}`;
}

// Visits listed before "Show all".
const FIRST_VISITS = 10;
// A closed visit shorter than this is a machine crossing the field, such as
// a drone flying over it; hidden unless asked for.
const PASS_OVER_S = 60;

function seconds(v: Visit, now: Date): number {
  const end = v.exited_at ? new Date(v.exited_at) : now;
  return (end.getTime() - new Date(v.entered_at).getTime()) / 1000;
}

const isPassOver = (v: Visit, now: Date) => v.exited_at !== null && seconds(v, now) < PASS_OVER_S;

// Every stay of a machine in the field, newest first. Pass-overs are hidden
// and the list stops at ten until asked. Give it a key per day, so a new day
// starts folded again.
interface VisitsCardProps {
  visits: Visit[] | null;
  loading: boolean;
  day: Date;
  now: Date;
}

export default function VisitsCard({ visits, loading, day, now }: VisitsCardProps) {
  const [withPassOvers, setWithPassOvers] = useState(false);
  const [all, setAll] = useState(false);

  const sorted = [...(visits ?? [])].sort((a, b) => b.entered_at.localeCompare(a.entered_at));
  const passOvers = sorted.filter((v) => isPassOver(v, now)).length;
  const listed = withPassOvers ? sorted : sorted.filter((v) => !isPassOver(v, now));
  const shown = all ? listed : listed.slice(0, FIRST_VISITS);

  const toggle =
    passOvers > 0 ? (
      <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-soft">
        <input type="checkbox" className="size-4 accent-primary" checked={withPassOvers} onChange={(e) => setWithPassOvers(e.target.checked)} />
        Show visits under 1 min ({passOvers})
      </label>
    ) : null;

  return (
    <Card title="Visits" actions={toggle} className="xl:col-span-2">
      {visits === null ? (
        <p className="m-0 text-[13.5px] text-muted">{loading ? 'Loading' : 'No data.'}</p>
      ) : sorted.length === 0 ? (
        <p className="m-0 text-[13.5px] text-muted">No visits on this day.</p>
      ) : listed.length === 0 ? (
        <p className="m-0 text-[13.5px] text-muted">Only visits under 1 min on this day.</p>
      ) : (
        <>
          <ul className="m-0 list-none p-0">
            {shown.map((v) => (
              <li
                key={`${v.device_id}-${v.entered_at}`}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-t border-line-soft py-2.5 first:border-t-0 text-[13.5px]"
              >
                <Link to={`/machines/${v.device_id}`} className="min-w-[110px] font-semibold text-ink no-underline hover:text-link hover:underline">
                  {v.device_name}
                </Link>
                <span className="flex-1 text-ink-soft">
                  {when(v.entered_at, day)} to {v.exited_at ? when(v.exited_at, day) : 'now'}
                </span>
                <span className={v.exited_at ? 'text-muted' : 'font-semibold text-on-primary-soft'}>
                  {v.exited_at ? formatDuration(seconds(v, now)) : `Inside for ${formatDuration(seconds(v, now))}`}
                </span>
              </li>
            ))}
          </ul>
          {listed.length > FIRST_VISITS && (
            <div className="flex items-center justify-between gap-3 border-t border-line-soft pt-3 text-[13px] text-muted">
              <span>
                {all ? `All ${listed.length} visits` : `${FIRST_VISITS} of ${listed.length} visits`}
              </span>
              <button type="button" onClick={() => setAll((a) => !a)} className="rounded-md px-2 py-1 font-semibold text-link hover:bg-sunken">
                {all ? 'Show fewer' : `Show all ${listed.length}`}
              </button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
