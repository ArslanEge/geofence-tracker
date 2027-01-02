// Days for the statistics pages, in the browser's time zone. A day is kept
// as "YYYY-MM-DD" so it can live in the address bar.

export type DayKey = string;

export interface DayRange {
  since: Date;
  until: Date;
}

const labelFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const labelFormatWithYear = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const shortFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const shortFormatWithYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// The local midnight a day starts at, or null for anything that is not a
// real date ("2026-02-30" included).
export function parseDay(value: string | null): Date | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dayKey(date) === value ? date : null;
}

export function dayStart(day: DayKey): Date {
  return parseDay(day) ?? new Date(NaN);
}

// Calendar days, not 24-hour steps, so a DST change moves nothing.
export function addDays(day: DayKey, days: number): DayKey {
  const date = dayStart(day);
  date.setDate(date.getDate() + days);
  return dayKey(date);
}

// The whole day; today ends now.
export function dayRange(day: DayKey, now: Date = new Date()): DayRange {
  const since = dayStart(day);
  const until = day === dayKey(now) ? now : dayStart(addDays(day, 1));
  return { since, until };
}

// "Today", "Yesterday", "Wednesday 30 December"; the year only when it is
// not this year.
export function dayLabel(day: DayKey, now: Date = new Date()): string {
  const today = dayKey(now);
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  const date = dayStart(day);
  return (date.getFullYear() === now.getFullYear() ? labelFormat : labelFormatWithYear).format(date);
}

// The same, short enough for a button: "Today", "Wed 30 Dec", "30 Dec 2025".
export function dayShortLabel(day: DayKey, now: Date = new Date()): string {
  const label = dayLabel(day, now);
  if (label === 'Today' || label === 'Yesterday') return label;
  const date = dayStart(day);
  return (date.getFullYear() === now.getFullYear() ? shortFormat : shortFormatWithYear).format(date);
}

// For the middle of a sentence: "today", "yesterday", "on Wednesday 30 December".
export function dayPhrase(day: DayKey, now: Date = new Date()): string {
  const label = dayLabel(day, now);
  return label === 'Today' || label === 'Yesterday' ? label.toLowerCase() : `on ${label}`;
}

export function clampDay(day: DayKey, min: DayKey, max: DayKey): DayKey {
  if (day < max && day > min) return day;
  return day >= max ? max : min;
}
