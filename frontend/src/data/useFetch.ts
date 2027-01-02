import { useEffect, useState } from 'react';
import { useAppData } from './context';

interface Loaded<T> {
  key: string;
  value: T | null;
}

// Loads something a single page needs (a report, a field's coverage).
// `key` says what is loaded: when it changes, the old result is dropped
// and `loading` is true until the new one arrives. `version` only asks for
// a fresh copy of the same thing (e.g. today's figures once a minute): the
// old result stays on screen meanwhile. `load` gets the session token;
// errors go to the shared error notice.
export function useFetch<T>(
  key: string | null,
  load: (token: string) => Promise<T>,
  version: number = 0,
): { data: T | null; loading: boolean; reload: () => void } {
  const { token, reportError } = useAppData();
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    load(token)
      .then((value) => {
        if (!cancelled) setLoaded({ key, value });
      })
      .catch((err) => {
        if (cancelled) return;
        reportError(err, 'Could not load the data.');
        setLoaded({ key, value: null });
      });
    return () => {
      cancelled = true;
    };
    // `load` is a new function on every render; the key says what it loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version, round, token]);

  const current = loaded && loaded.key === key ? loaded.value : null;
  return {
    data: current,
    loading: key !== null && (loaded === null || loaded.key !== key),
    reload: () => setRound((r) => r + 1),
  };
}
