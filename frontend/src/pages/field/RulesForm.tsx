import { useState } from 'react';
import type { FormEvent } from 'react';
import Button from '../../components/Button';
import NumberField from '../../components/NumberField';
import { useAppData } from '../../data/context';
import { useToasts } from '../../feedback/toasts';
import type { Geofence } from '../../lib/types';

const MAX_SPEED_KMH = 300;
const MAX_STAY_MINUTES = 7 * 24 * 60;

// An empty box means "no rule". Returns the number, null for empty, or an
// error message.
function parse(raw: string, max: number, what: string): number | null | string {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return `Enter a ${what} above 0, or leave it empty.`;
  if (n > max) return `The ${what} can be at most ${max}.`;
  return n;
}

function asText(value: number | null): string {
  return value === null ? '' : String(value);
}

// The field's speed limit and maximum stay. Machines breaking them raise
// alerts; a rule applies from the next position on.
export default function RulesForm({ field }: { field: Geofence }) {
  const { setFieldRules } = useAppData();
  const toasts = useToasts();
  const [speed, setSpeed] = useState(asText(field.speed_limit_kmh));
  const [stay, setStay] = useState(asText(field.max_stay_minutes));
  const [errors, setErrors] = useState<{ speed?: string; stay?: string }>({});
  const [busy, setBusy] = useState(false);

  const changed = speed.trim() !== asText(field.speed_limit_kmh) || stay.trim() !== asText(field.max_stay_minutes);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const speedValue = parse(speed, MAX_SPEED_KMH, 'speed');
    const stayValue = parse(stay, MAX_STAY_MINUTES, 'time');
    const next = {
      speed: typeof speedValue === 'string' ? speedValue : undefined,
      stay:
        typeof stayValue === 'string'
          ? stayValue
          : stayValue !== null && !Number.isInteger(stayValue)
            ? 'Enter whole minutes.'
            : undefined,
    };
    setErrors(next);
    if (next.speed || next.stay) return;

    setBusy(true);
    const saved = await setFieldRules(field.id, {
      speed_limit_kmh: speedValue as number | null,
      max_stay_minutes: stayValue as number | null,
    });
    setBusy(false);
    if (saved) toasts.success(`Rules for ${saved.name} saved.`);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-1">
      <p className="m-0 mb-3 text-[13px] text-muted">
        A machine that breaks a rule raises an alert. Leave a box empty for no limit.
      </p>
      <div className="grid gap-x-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <NumberField
          id="rule-speed"
          label="Speed limit"
          unit="km/h"
          min={1}
          max={MAX_SPEED_KMH}
          step="any"
          placeholder="No limit"
          value={speed}
          error={errors.speed}
          onChange={(e) => {
            setSpeed(e.target.value);
            setErrors((x) => ({ ...x, speed: undefined }));
          }}
        />
        <NumberField
          id="rule-stay"
          label="Maximum stay"
          unit="min"
          min={1}
          max={MAX_STAY_MINUTES}
          step={1}
          placeholder="No limit"
          value={stay}
          error={errors.stay}
          onChange={(e) => {
            setStay(e.target.value);
            setErrors((x) => ({ ...x, stay: undefined }));
          }}
        />
      </div>
      <div>
        <Button type="submit" variant="primary" size="sm" disabled={busy || !changed}>
          Save rules
        </Button>
      </div>
    </form>
  );
}
