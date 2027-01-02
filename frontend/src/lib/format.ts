// Display formats from DESIGN.md: 24-hour times, "Friday, 1 January" in
// headers, a space before units.

const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const shortDateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

export function formatTime(value: string | Date): string {
  return timeFormat.format(new Date(value));
}

// "Today", "Yesterday" or "29 Dec", used to group lists by day.
export function formatDayLabel(value: string | Date): string {
  const date = new Date(value);
  const today = startOfDay(new Date());
  const day = startOfDay(date);
  const diffDays = Math.round((today.getTime() - day.getTime()) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return shortDateFormat.format(date);
}

// "just now", "4 min ago", "2 h ago", "3 days ago"
export function formatRelative(value: string | Date, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - new Date(value).getTime()) / 1000));
  if (seconds < 20) return 'just now';
  if (seconds < 60) return `${seconds} s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

export function startOfDay(value: Date): Date {
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isSameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

// "45 min", "2 h 5 min", "under 1 min", "0 min"
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes === 0 && seconds >= 1) return 'under 1 min';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

// "12.4 km", "850 m"
export function formatDistance(metres: number): string {
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;
}

// "20.2 ha"
export function formatHectares(ha: number): string {
  return `${ha < 10 ? ha.toFixed(2) : ha.toFixed(1)} ha`;
}

// "15 km/h limit, 2 h max stay", or null when the field has no rules.
export function describeRules(speed: number | null, stayMinutes: number | null): string | null {
  const parts: string[] = [];
  if (speed !== null) parts.push(`${speed} km/h limit`);
  if (stayMinutes !== null) parts.push(`${formatDuration(stayMinutes * 60)} max stay`);
  return parts.length ? parts.join(', ') : null;
}
