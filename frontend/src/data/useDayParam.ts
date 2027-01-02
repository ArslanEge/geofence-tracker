import { useSearchParams } from 'react-router';
import { clampDay, dayKey, parseDay } from '../lib/days';
import type { DayKey } from '../lib/days';

// The day a statistics page shows, kept in ?day=YYYY-MM-DD so a link opens
// the same day. No parameter means today; a day outside [first, today] is
// moved to the nearest end.
export function useDayParam(first: DayKey, now: Date): [DayKey, (day: DayKey) => void] {
  const [params, setParams] = useSearchParams();
  const today = dayKey(now);
  const asked = parseDay(params.get('day'));
  const day = asked ? clampDay(dayKey(asked), first, today) : today;

  function setDay(next: DayKey) {
    setParams(next === today ? {} : { day: next }, { replace: true });
  }

  return [day, setDay];
}
