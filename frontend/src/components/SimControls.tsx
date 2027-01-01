import { useState } from 'react';
import { useAppData } from '../data/context';
import type { Device, SimAction } from '../lib/types';
import Button from './Button';
import { PauseIcon, PlayIcon, StopIcon } from './icons';

interface SimControlsProps {
  device: Device;
  size?: 'sm' | 'md';
}

// Start, pause and stop the simulated machine driving its route.
export default function SimControls({ device, size = 'sm' }: SimControlsProps) {
  const { simulate } = useAppData();
  const [busy, setBusy] = useState(false);

  async function run(action: SimAction) {
    setBusy(true);
    await simulate(device.id, action);
    setBusy(false);
  }

  const status = device.sim_status;
  const noRoute = device.route === null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size={size}
        variant="secondary"
        icon={<PlayIcon />}
        disabled={busy || noRoute || status === 'running'}
        title={noRoute ? 'Draw a route for this machine first' : undefined}
        onClick={() => run('start')}
      >
        {status === 'paused' ? 'Resume' : 'Start'}
      </Button>
      <Button
        size={size}
        variant="secondary"
        icon={<PauseIcon />}
        disabled={busy || status !== 'running'}
        onClick={() => run('pause')}
      >
        Pause
      </Button>
      <Button
        size={size}
        variant="secondary"
        icon={<StopIcon />}
        disabled={busy || status === 'stopped'}
        onClick={() => run('stop')}
      >
        Stop
      </Button>
    </div>
  );
}
