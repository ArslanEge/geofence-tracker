import { useEffect, useState } from 'react';
import Button from './Button';
import { TrashIcon } from './icons';

interface ConfirmButtonProps {
  label: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<unknown>;
}

// A delete button that asks once more before it acts: the first click
// turns it into "Confirm delete" for a few seconds.
export default function ConfirmButton({ label, confirmLabel, onConfirm }: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  async function handleClick() {
    if (!armed) {
      setArmed(true);
      return;
    }
    setBusy(true);
    await onConfirm();
    setBusy(false);
    setArmed(false);
  }

  return (
    <Button
      size="sm"
      variant="danger"
      icon={armed ? undefined : <TrashIcon />}
      disabled={busy}
      onClick={handleClick}
      className={armed ? 'border-danger! bg-danger! text-white!' : ''}
    >
      {armed ? confirmLabel : label}
    </Button>
  );
}
