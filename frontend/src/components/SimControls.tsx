import { useState } from 'react';
import { Link } from 'react-router';
import { useAppData } from '../data/context';
import type { Device, SimAction } from '../lib/types';
import Button from './Button';
import { PauseIcon, PlayIcon, StopIcon } from './icons';

interface SimControlsProps {
  device: Device;
  size?: 'sm' | 'md';
  // In a list: keep Stop's place when it is hidden, so rows line up.
  aligned?: boolean;
  // Offer "Draw route" when there is no route; off where the page has its own.
  drawLink?: boolean;
}

// Both labels share one cell, so the first button is always as wide as its
// longest label and the buttons stay in line down a list.
function Label({ text }: { text: string }) {
  return (
    <span className="grid">
      <span className="col-start-1 row-start-1">{text}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        Resume
      </span>
    </span>
  );
}

// Only what can be done right now: Start when stopped, Pause and Stop while
// driving, Resume and Stop when paused.
export default function SimControls({ device, size = 'sm', aligned = false, drawLink = true }: SimControlsProps) {
  const { simulate } = useAppData();
  const [busy, setBusy] = useState(false);

  async function run(action: SimAction) {
    setBusy(true);
    await simulate(device.id, action);
    setBusy(false);
  }

  const status = device.sim_status;

  let first;
  if (status === 'running') {
    first = (
      <Button size={size} icon={<PauseIcon />} disabled={busy} onClick={() => run('pause')}>
        <Label text="Pause" />
      </Button>
    );
  } else if (device.route === null) {
    first = drawLink && (
      <Link
        to={`/machines/${device.id}?draw=1`}
        className={`inline-flex items-center justify-center rounded-md px-3 font-semibold whitespace-nowrap text-link hover:bg-sunken ${
          size === 'sm' ? 'h-8 text-[13px]' : 'h-10 text-sm'
        }`}
      >
        Draw route
      </Link>
    );
  } else {
    first = (
      <Button size={size} icon={<PlayIcon />} disabled={busy} onClick={() => run('start')}>
        <Label text={status === 'paused' ? 'Resume' : 'Start'} />
      </Button>
    );
  }

  const stop = (
    <Button size={size} icon={<StopIcon />} disabled={busy} onClick={() => run('stop')}>
      Stop
    </Button>
  );

  return (
    <div className="flex items-center gap-2">
      {first}
      {status !== 'stopped'
        ? stop
        : aligned && (
            // visibility: hidden, so it is neither seen, focused nor read out.
            <span aria-hidden="true" className="invisible">
              {stop}
            </span>
          )}
    </div>
  );
}
