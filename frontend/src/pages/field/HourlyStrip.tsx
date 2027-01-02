import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { formatDuration } from '../../lib/format';
import type { HourSlot, Visit } from '../../lib/types';

const hourFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const HOUR_MS = 3_600_000;
// Machines listed in the bubble before "and N more".
const MAX_LISTED = 4;

interface MachineShare {
  name: string;
  seconds: number;
}

// Who was in the field during one hour, worked out from the visits the
// same way the backend adds up the hour: the part of each visit inside it.
function machinesInHour(visits: Visit[], start: Date, now: Date): MachineShare[] {
  const from = start.getTime();
  const to = from + HOUR_MS;
  const byMachine = new Map<string, MachineShare>();
  for (const v of visits) {
    const entered = new Date(v.entered_at).getTime();
    const exited = v.exited_at ? new Date(v.exited_at).getTime() : now.getTime();
    const seconds = (Math.min(exited, to) - Math.max(entered, from)) / 1000;
    if (seconds <= 0) continue;
    const share = byMachine.get(v.device_id) ?? { name: v.device_name, seconds: 0 };
    share.seconds += seconds;
    byMachine.set(v.device_id, share);
  }
  return [...byMachine.values()].sort((a, b) => b.seconds - a.seconds);
}

// How busy the field was, hour by hour: one bar per hour, as tall as the
// machine-minutes spent in the field in that hour. Hovering a bar, or
// moving along them with the arrow keys, shows who was there.
export default function HourlyStrip({ slots, visits, now }: { slots: HourSlot[]; visits: Visit[]; now: Date }) {
  const [active, setActive] = useState<number | null>(null);
  const tipId = useId();
  const max = Math.max(60, ...slots.map((s) => s.machine_minutes));
  const total = slots.reduce((sum, s) => sum + s.machine_minutes, 0);

  if (total === 0) {
    return <p className="m-0 text-[13.5px] text-muted">No machine was in this field on this day.</p>;
  }

  function onKeyDown(e: KeyboardEvent) {
    const last = slots.length - 1;
    const current = active ?? 0;
    const next =
      e.key === 'ArrowRight' ? Math.min(last, current + 1)
      : e.key === 'ArrowLeft' ? Math.max(0, current - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
  }

  const slot = active === null ? null : slots[active];
  const start = slot ? new Date(slot.start) : null;
  const machines = slot && start ? machinesInHour(visits, start, now) : [];
  // The bubble sits beside the bar, on the side with more room, so it never
  // covers the bar it describes or leaves the card.
  const place =
    active === null ? {}
    : active < slots.length / 2 ? { left: `calc(${((active + 1) / slots.length) * 100}% + 8px)` }
    : { right: `calc(${(1 - active / slots.length) * 100}% + 8px)` };
  const shown = machines.slice(0, MAX_LISTED);

  return (
    <div>
      <div
        role="group"
        tabIndex={0}
        aria-label={`Machine-minutes in the field per hour, ${Math.round(total)} in total. Use the arrow keys to go through the hours.`}
        aria-describedby={slot ? tipId : undefined}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? Math.max(0, slots.findIndex((s) => s.machine_minutes > 0)))}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
        className="relative flex h-24 items-end gap-[3px] rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        {slots.map((s, i) => {
          const minutes = Math.round(s.machine_minutes);
          return (
            // The whole column reacts to the pointer, so short bars are easy to hit.
            <div key={s.start} className="flex h-full flex-1 items-end" onMouseEnter={() => setActive(i)}>
              <div
                className={`w-full rounded-t-[3px] bg-chart-bar ${active === i ? 'brightness-90' : ''}`}
                style={{ height: minutes === 0 ? '2px' : `${Math.max(6, (s.machine_minutes / max) * 100)}%`, opacity: minutes === 0 ? 0.35 : 1 }}
              />
            </div>
          );
        })}

        {slot && start && (
          <div
            id={tipId}
            role="tooltip"
            className="pointer-events-none absolute top-0 z-20 w-56 rounded-md border border-line bg-surface px-3 py-2 text-[12.5px] leading-snug text-ink-soft shadow-[0_8px_24px_rgba(15,42,27,0.14)]"
            style={place}
          >
            <p className="m-0 font-semibold text-ink">
              {hourFormat.format(start)} to {hourFormat.format(new Date(start.getTime() + HOUR_MS))}
            </p>
            {machines.length === 0 ? (
              <p className="m-0 mt-0.5 text-muted">No machine in the field.</p>
            ) : (
              <>
                <ul className="m-0 mt-1 list-none p-0">
                  {shown.map((m) => (
                    <li key={m.name} className="flex justify-between gap-3">
                      <span>{m.name}</span>
                      <span className="text-ink">{formatDuration(m.seconds)}</span>
                    </li>
                  ))}
                </ul>
                {machines.length > shown.length && <p className="m-0 text-muted">and {machines.length - shown.length} more</p>}
                {machines.length > 1 && (
                  <p className="m-0 mt-1 border-t border-line-soft pt-1 text-muted">
                    {formatDuration(slot.machine_minutes * 60)} of machine time
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
      <div className="mt-1.5 flex gap-[3px] text-[11.5px] text-muted" aria-hidden="true">
        {slots.map((s, i) => (
          <span key={s.start} className="flex-1 text-left">
            {i % 3 === 0 ? hourFormat.format(new Date(s.start)).slice(0, 2) : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
