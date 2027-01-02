import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import DialogHost from './DialogHost';
import { DialogContext } from './dialogs';
import type { ConfirmOptions, DialogRequest, Dialogs, PromptOptions } from './dialogs';
import { ToastContext } from './toasts';
import type { Toast, Toasts } from './toasts';

const INFO_MS = 6000;
const SUCCESS_MS = 4000;

// Provides toasts and dialogs to every page. The dialog is drawn here; the
// toast is drawn by ToastHost inside the app shell, which also shows errors
// and a lost connection in the same place.
export default function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const seq = useRef(0);
  const dialogRef = useRef<DialogRequest | null>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const dismiss = useCallback((id?: number) => {
    setToast((current) => (id === undefined || current?.id === id ? null : current));
  }, []);

  const present = useCallback(
    (message: string, kind: Toast['kind'], ms: number, action?: Toast['action']) => {
      window.clearTimeout(timer.current);
      const next: Toast = { id: ++seq.current, message, kind, action };
      setToast(next);
      timer.current = window.setTimeout(() => dismiss(next.id), ms);
    },
    [dismiss],
  );

  const toasts = useMemo<Toasts>(
    () => ({
      current: toast,
      show: (message, options) => present(message, 'info', options?.ms ?? INFO_MS, options?.action),
      success: (message) => present(message, 'success', SUCCESS_MS),
      dismiss,
    }),
    [toast, present, dismiss],
  );

  const open = useCallback((request: Omit<DialogRequest, 'resolve' | 'id'>) => {
    // A new dialog cancels the one that is open.
    dialogRef.current?.resolve(null);
    return new Promise<string | boolean | null>((resolve) => {
      const full: DialogRequest = {
        ...request,
        id: ++seq.current,
        resolve: (value) => {
          dialogRef.current = null;
          setDialog(null);
          resolve(value);
        },
      };
      dialogRef.current = full;
      setDialog(full);
    });
  }, []);

  const dialogs = useMemo<Dialogs>(
    () => ({
      current: dialog,
      confirm: (options: ConfirmOptions) =>
        open({ kind: 'confirm', confirmLabel: 'Confirm', ...options }).then((v) => v === true),
      prompt: (options: PromptOptions) =>
        open({ kind: 'prompt', confirmLabel: 'Save', ...options }).then((v) => (typeof v === 'string' ? v : null)),
    }),
    [dialog, open],
  );

  return (
    <ToastContext.Provider value={toasts}>
      <DialogContext.Provider value={dialogs}>
        {children}
        <DialogHost />
      </DialogContext.Provider>
    </ToastContext.Provider>
  );
}
