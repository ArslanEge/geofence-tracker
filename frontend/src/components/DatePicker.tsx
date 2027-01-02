import { useEffect, useId, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import type { ChevronProps } from 'react-day-picker';
import { addDays, dayKey, dayLabel, dayShortLabel, dayStart } from '../lib/days';
import type { DayKey } from '../lib/days';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from './icons';

interface DatePickerProps {
  value: DayKey;
  onChange: (day: DayKey) => void;
  // The first day that can have data: nothing before it is offered.
  first: DayKey;
  now: Date;
}

function Chevron({ orientation }: ChevronProps) {
  return orientation === 'right' ? <ChevronRightIcon /> : <ChevronLeftIcon />;
}

// The focus ring sits inside each part: the box clips anything outside it.
const stepButton =
  'inline-flex w-8 items-center focus-visible:outline-offset-[-2px] justify-center text-muted hover:bg-sunken hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-muted';

const navButton =
  'inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-sunken hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent';

// Which day a statistics page shows: arrows step one day, the label opens a
// month calendar. Days after today and before `first` cannot be picked.
export default function DatePicker({ value, onChange, first, now }: DatePickerProps) {
  const today = dayKey(now);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialogId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function pick(day: DayKey) {
    onChange(day);
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div ref={root} className="relative">
      <div className="inline-flex h-10 overflow-hidden rounded-md border border-line bg-surface">
        <button type="button" className={stepButton} aria-label="Previous day" disabled={value <= first} onClick={() => onChange(addDays(value, -1))}>
          <ChevronLeftIcon />
        </button>
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? dialogId : undefined}
          aria-label={`Day: ${dayLabel(value, now)}. Choose another day`}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex min-w-[136px] items-center justify-center gap-2 border-x border-line px-3 text-sm font-medium text-ink hover:bg-sunken focus-visible:outline-offset-[-2px]"
        >
          <CalendarIcon className="text-muted" />
          {dayShortLabel(value, now)}
        </button>
        <button type="button" className={stepButton} aria-label="Next day" disabled={value >= today} onClick={() => onChange(addDays(value, 1))}>
          <ChevronRightIcon />
        </button>
      </div>

      {open && (
        <div
          id={dialogId}
          role="dialog"
          aria-label="Choose a day"
          className="absolute top-full right-0 z-40 mt-1.5 rounded-lg border border-line bg-surface p-3 shadow-[0_12px_32px_rgba(15,42,27,0.16)]"
        >
          <DayPicker
            mode="single"
            selected={dayStart(value)}
            onSelect={(date) => date && pick(dayKey(date))}
            defaultMonth={dayStart(value)}
            startMonth={dayStart(first)}
            endMonth={dayStart(today)}
            disabled={[{ before: dayStart(first) }, { after: dayStart(today) }]}
            weekStartsOn={1}
            showOutsideDays
            autoFocus
            components={{ Chevron }}
            classNames={{
              root: 'text-[13.5px] text-ink',
              months: 'relative',
              month_caption: 'flex h-8 items-center pl-1',
              caption_label: 'text-sm font-semibold',
              nav: 'absolute top-0 right-0 flex items-center gap-0.5',
              button_previous: navButton,
              button_next: navButton,
              month_grid: 'mt-2 border-collapse',
              weekday: 'h-8 w-9 text-center text-[11.5px] font-medium text-muted',
              day: 'p-0 text-center',
              day_button:
                'size-9 cursor-pointer rounded-md text-[13.5px] text-ink hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
              today: '[&>button]:font-bold [&>button]:text-link',
              selected: '[&>button]:bg-primary [&>button]:text-white! [&>button]:hover:bg-primary-hover',
              outside: '[&>button]:text-muted',
              disabled: '[&>button]:cursor-not-allowed [&>button]:text-muted [&>button]:opacity-40 [&>button]:hover:bg-transparent',
            }}
          />
          <div className="mt-2 flex justify-end border-t border-line-soft pt-2">
            <button
              type="button"
              disabled={value === today}
              onClick={() => pick(today)}
              className="rounded-md px-2.5 py-1 text-[13px] font-semibold text-link hover:bg-sunken disabled:cursor-default disabled:text-muted disabled:hover:bg-transparent"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
