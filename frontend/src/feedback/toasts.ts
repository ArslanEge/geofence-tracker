import { createContext, useContext } from 'react';

// One short notice at the top of the screen, optionally with an action
// ("Machine deleted · View alerts"). A new notice replaces the current one.
// success() is the green confirmation after something was created, saved or
// deleted ("Machine Tractor 1 deleted.").
export interface Toast {
  id: number;
  message: string;
  kind: 'info' | 'success';
  action?: { label: string; run: () => void };
}

export interface Toasts {
  current: Toast | null;
  show: (message: string, options?: { action?: Toast['action']; ms?: number }) => void;
  success: (message: string) => void;
  dismiss: (id?: number) => void;
}

export const ToastContext = createContext<Toasts | null>(null);

export function useToasts(): Toasts {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToasts must be used inside FeedbackProvider');
  return value;
}
