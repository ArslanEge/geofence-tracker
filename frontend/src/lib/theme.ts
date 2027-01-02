import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const KEY = 'geofence_theme';
const listeners = new Set<() => void>();

function readTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

let theme = readTheme();

// Puts the theme on <html data-theme>, which switches the CSS tokens
// (index.css). index.html does the same before the app loads, so a dark
// page never flashes white.
function apply() {
  document.documentElement.dataset.theme = theme;
  listeners.forEach((l) => l());
}

export function setTheme(next: Theme) {
  theme = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Without storage the choice lasts until the page is reloaded.
  }
  apply();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The theme in use; light unless the user picked dark in Settings.
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => theme);
}

apply();
