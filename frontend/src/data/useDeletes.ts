import { useCallback } from 'react';
import { useDialogs } from '../feedback/dialogs';
import { useToasts } from '../feedback/toasts';
import { plural } from '../lib/format';
import { machinesInside } from '../lib/geo';
import type { Device, Geofence } from '../lib/types';
import { useAppData } from './context';

// Deleting asks first in a dialog that says what goes with it, then
// confirms with a toast. Each hook resolves to true when the item was deleted.

export function useDeleteMachine() {
  const { deleteDevice, alarms } = useAppData();
  const { confirm } = useDialogs();
  const toasts = useToasts();

  return useCallback(
    async (device: Device) => {
      const alerts = alarms.filter((a) => a.device_id === device.id).length;
      const ok = await confirm({
        title: `Delete ${device.name}?`,
        message:
          `Its route, its position history and ${alerts === 0 ? 'its alerts' : `${alerts} ${plural(alerts, 'alert', 'alerts')}`} ` +
          'are deleted with it. This cannot be undone.',
        confirmLabel: 'Delete machine',
        danger: true,
      });
      if (!ok) return false;
      const deleted = await deleteDevice(device.id);
      if (deleted) toasts.success(`Machine ${device.name} deleted.`);
      return deleted;
    },
    [alarms, confirm, deleteDevice, toasts],
  );
}

export function useDeleteField() {
  const { deleteGeofence, devices } = useAppData();
  const { confirm } = useDialogs();
  const toasts = useToasts();

  return useCallback(
    async (field: Geofence) => {
      const inside = machinesInside(field, devices).length;
      const ok = await confirm({
        title: `Delete ${field.name}?`,
        message:
          (inside > 0 ? `${inside} ${plural(inside, 'machine is', 'machines are')} inside it right now. ` : '') +
          'Its alerts and visits are deleted with it. This cannot be undone.',
        confirmLabel: 'Delete field',
        danger: true,
      });
      if (!ok) return false;
      const deleted = await deleteGeofence(field.id);
      if (deleted) toasts.success(`Field ${field.name} deleted.`);
      return deleted;
    },
    [devices, confirm, deleteGeofence, toasts],
  );
}
