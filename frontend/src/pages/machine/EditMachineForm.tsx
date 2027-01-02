import { useState } from 'react';
import type { FormEvent } from 'react';
import Button from '../../components/Button';
import NumberField from '../../components/NumberField';
import Select from '../../components/Select';
import { useAppData } from '../../data/context';
import { useToasts } from '../../feedback/toasts';
import {
  DEFAULT_SPEEDS,
  KIND_LABELS,
  MACHINE_KINDS,
  MAX_SPEED_KMH,
  MAX_WIDTH_M,
  MIN_SPEED_KMH,
  MIN_WIDTH_M,
} from '../../lib/machines';
import type { Device, MachineKind } from '../../lib/types';

interface EditMachineFormProps {
  device: Device;
  onDone: () => void;
}

// Name, kind, working width and simulation speed. The width sets how wide
// a strip the machine works, which is what field coverage is measured
// with; the speed is how fast the simulator drives it.
export default function EditMachineForm({ device, onDone }: EditMachineFormProps) {
  const { updateDevice } = useAppData();
  const toasts = useToasts();
  const [name, setName] = useState(device.name);
  const [kind, setKind] = useState<MachineKind>(device.kind);
  const [width, setWidth] = useState(String(device.working_width_m));
  const [speed, setSpeed] = useState(String(device.sim_speed_kmh));
  const [errors, setErrors] = useState<{ name?: string; width?: string; speed?: string }>({});

  // Changing the kind offers that kind's usual speed, unless the speed was
  // already set to something of its own.
  function changeKind(next: MachineKind) {
    if (Number(speed) === DEFAULT_SPEEDS[kind]) setSpeed(String(DEFAULT_SPEEDS[next]));
    setKind(next);
  }
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    const widthValue = Number(width);
    const speedValue = Number(speed);
    const next = {
      name: trimmed ? undefined : 'Enter a name.',
      width:
        width.trim() === '' || !Number.isFinite(widthValue) || widthValue < MIN_WIDTH_M || widthValue > MAX_WIDTH_M
          ? `Enter a width between ${MIN_WIDTH_M} and ${MAX_WIDTH_M} m.`
          : undefined,
      speed:
        speed.trim() === '' || !Number.isFinite(speedValue) || speedValue < MIN_SPEED_KMH || speedValue > MAX_SPEED_KMH
          ? `Enter a speed between ${MIN_SPEED_KMH} and ${MAX_SPEED_KMH} km/h.`
          : undefined,
    };
    setErrors(next);
    if (next.name || next.width || next.speed) return;

    setBusy(true);
    const saved = await updateDevice(device.id, {
      name: trimmed,
      kind,
      working_width_m: widthValue,
      sim_speed_kmh: speedValue,
    });
    setBusy(false);
    if (saved) {
      toasts.success(`${saved.name} saved.`);
      onDone();
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-1">
      <div className="flex flex-col gap-1">
        <label htmlFor="machine-edit-name" className="text-[13px] font-medium text-ink-soft">
          Name
        </label>
        <input
          id="machine-edit-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setErrors((x) => ({ ...x, name: undefined }));
          }}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby="machine-edit-name-error"
          className={`h-10 rounded-md border bg-surface px-3 text-sm outline-none focus:border-primary ${
            errors.name ? 'border-danger' : 'border-line'
          }`}
        />
        <span id="machine-edit-name-error" aria-live="polite" className="min-h-[18px] text-[12.5px] text-danger-text">
          {errors.name}
        </span>
      </div>
      <div className="flex flex-col gap-1 pb-[22px]">
        <label htmlFor="machine-edit-kind" className="text-[13px] font-medium text-ink-soft">
          Kind
        </label>
        <Select
          id="machine-edit-kind"
          value={kind}
          onValueChange={(v) => changeKind(v as MachineKind)}
          options={MACHINE_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))}
        />
      </div>
      <NumberField
        id="machine-edit-width"
        label="Working width"
        unit="m"
        min={MIN_WIDTH_M}
        max={MAX_WIDTH_M}
        step="any"
        value={width}
        error={errors.width}
        onChange={(e) => {
          setWidth(e.target.value);
          setErrors((x) => ({ ...x, width: undefined }));
        }}
      />
      <NumberField
        id="machine-edit-speed"
        label="Simulation speed"
        unit="km/h"
        min={MIN_SPEED_KMH}
        max={MAX_SPEED_KMH}
        step="any"
        value={speed}
        error={errors.speed}
        onChange={(e) => {
          setSpeed(e.target.value);
          setErrors((x) => ({ ...x, speed: undefined }));
        }}
      />
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={busy}>
          Save
        </Button>
        <Button size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
