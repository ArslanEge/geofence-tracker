import { createContext, useContext } from 'react';

// Promise-based confirm and prompt dialogs, drawn by DialogHost instead of
// the browser's window.confirm and window.prompt.
export interface DialogRequest {
  id: number;
  kind: 'confirm' | 'prompt';
  title: string;
  message?: string;
  confirmLabel: string;
  danger?: boolean;
  neutral?: boolean;
  value?: string;
  placeholder?: string;
  resolve: (value: string | boolean | null) => void;
}

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  // Red, for what cannot be undone.
  danger?: boolean;
  // Dark instead of green, for a big step that can be undone, like stopping
  // every machine.
  neutral?: boolean;
}

export interface PromptOptions {
  title: string;
  message?: string;
  value?: string;
  placeholder?: string;
  confirmLabel?: string;
}

export interface Dialogs {
  current: DialogRequest | null;
  // Resolves to true when the user confirms, false when they cancel.
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  // Resolves to the entered text, or null when the user cancels.
  prompt: (options: PromptOptions) => Promise<string | null>;
}

export const DialogContext = createContext<Dialogs | null>(null);

export function useDialogs(): Dialogs {
  const value = useContext(DialogContext);
  if (!value) throw new Error('useDialogs must be used inside FeedbackProvider');
  return value;
}
