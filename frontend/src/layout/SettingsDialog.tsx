import { useEffect, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { CloseIcon, SignOutIcon } from '../components/icons';
import { useAppData } from '../data/context';
import { setTheme, useTheme } from '../lib/theme';
import type { Theme } from '../lib/theme';

// A small picture of the app in each theme, so the choice is visible.
const PREVIEW: Record<Theme, { page: string; sidebar: string; card: string; line: string; bar: string }> = {
  light: { page: '#F4F6F1', sidebar: '#0F2A1B', card: '#FFFFFF', line: '#E0E6DC', bar: '#16A34A' },
  dark: { page: '#141716', sidebar: '#0F1211', card: '#1A1E1C', line: '#2A2F2C', bar: '#4ADE80' },
};

function ThemePreview({ theme }: { theme: Theme }) {
  const c = PREVIEW[theme];
  return (
    <span aria-hidden="true" className="flex h-[74px] overflow-hidden rounded-md" style={{ background: c.page }}>
      <span className="w-5" style={{ background: c.sidebar }} />
      <span className="flex flex-1 flex-col gap-1.5 p-2">
        <span className="h-2 w-2/3 rounded-sm" style={{ background: c.line }} />
        <span className="flex flex-1 flex-col justify-end rounded" style={{ background: c.card, border: `1px solid ${c.line}` }}>
          <span className="m-1.5 h-1.5 w-1/2 rounded-full" style={{ background: c.bar }} />
        </span>
      </span>
    </span>
  );
}

const THEMES: { value: Theme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

interface SettingsDialogProps {
  onClose: () => void;
}

// Opened from the account at the bottom of the sidebar: the theme, the
// signed-in address and Sign out.
export default function SettingsDialog({ onClose }: SettingsDialogProps) {
  const { email, logout } = useAppData();
  const theme = useTheme();
  const closeRef = useRef<HTMLButtonElement>(null);

  // Focus the dialog while it is open and give focus back afterwards.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => previous?.focus();
  }, []);

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
    }
  }

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[70] grid place-items-center bg-scrim p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="animate-dialog-in flex w-full max-w-[460px] flex-col rounded-lg border border-line bg-surface text-ink shadow-[0_16px_48px_rgba(15,42,27,0.24)]"
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-1">
          <h2 id="settings-title" className="m-0 text-[17px] font-bold">
            Settings
          </h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted hover:bg-sunken hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>

        <section className="px-6 pt-3 pb-5">
          <h3 id="theme-heading" className="m-0 mb-2.5 text-[13.5px] font-semibold text-ink-soft">
            Appearance
          </h3>
          <div role="radiogroup" aria-labelledby="theme-heading" className="grid grid-cols-2 gap-3">
            {THEMES.map((t) => {
              const selected = theme === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setTheme(t.value)}
                  className={`flex flex-col gap-2 rounded-lg border p-2 text-left transition-colors duration-[120ms] ${
                    selected ? 'border-primary ring-1 ring-primary' : 'border-line hover:border-muted'
                  }`}
                >
                  <ThemePreview theme={t.value} />
                  <span className={`px-1 text-[13.5px] ${selected ? 'font-semibold' : 'text-ink-soft'}`}>{t.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="border-t border-line-soft px-6 pt-4 pb-5">
          <h3 className="m-0 mb-2 text-[13.5px] font-semibold text-ink-soft">Account</h3>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-xs text-muted">Signed in as</span>
              <span className="block truncate text-[13.5px] font-semibold" title={email ?? undefined}>
                {email ?? 'Unknown'}
              </span>
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-soft hover:bg-danger-soft hover:text-danger-text"
            >
              <SignOutIcon />
              Sign out
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
