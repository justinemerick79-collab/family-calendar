import { useCallback, useEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { addDays, toDate, type Day } from './dates';

const REFRESH_MS = 60_000;

/** Events for the days shown. Refreshes every minute and when the app comes back into view. */
export function useEvents(backend: Backend, days: Day[]) {
  const first = days[0]!;
  const last = days.at(-1)!;
  const key = `${first}/${last}`;
  // Ranges already seen show at once while the fresh copy loads.
  const [ranges, setRanges] = useState<Record<string, CalEvent[]>>({});
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const events = await backend.listEvents(toDate(first).toISOString(), toDate(addDays(last, 1)).toISOString());
      // A newer request has started since, so this answer may be out of date.
      if (mine !== latest.current) return;
      setRanges((old) => ({ ...old, [`${first}/${last}`]: events }));
      setError(null);
    } catch (e) {
      if (mine === latest.current) setError(e instanceof Error ? e.message : String(e));
    }
  }, [backend, first, last]);

  useEffect(() => {
    const run = () => void (document.visibilityState === 'visible' && refresh());
    run();
    const timer = setInterval(run, REFRESH_MS);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [refresh]);

  return { events: ranges[key], error, refresh };
}
