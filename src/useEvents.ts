import { messageOf } from './backend';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Backend } from './backend';
import { fromOtherRanges, readSavedEvents, saveEvents } from './savedEvents';
import { addDays, toDate, type Day } from './dates';

const REFRESH_MS = 60_000;

/** Events for the days shown. Refreshes every minute and when the app comes back into view. */
export function useEvents(backend: Backend, days: Day[]) {
  const first = days[0]!;
  const last = days.at(-1)!;
  const key = `${first}/${last}`;
  // Ranges already seen show at once while the fresh copy loads.
  const [ranges, setRanges] = useState(readSavedEvents);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const events = await backend.listEvents(toDate(first).toISOString(), toDate(addDays(last, 1)).toISOString());
      // A newer request has started since, so this answer may be out of date.
      if (mine !== latest.current) return;
      setRanges((old) => ({ ...old, [`${first}/${last}`]: { events, at: Date.now() } }));
      saveEvents(`${first}/${last}`, events);
      setError(null);
    } catch (e) {
      if (mine === latest.current) setError(messageOf(e));
    }
  }, [backend, first, last]);

  useEffect(() => {
    const run = () => void (document.visibilityState === 'visible' && refresh());
    run();
    const timer = setInterval(run, REFRESH_MS);
    document.addEventListener('visibilitychange', run);
    addEventListener('online', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      removeEventListener('online', run);
    };
  }, [refresh]);

  const known = ranges[key];
  const shown = useMemo(() => known ?? fromOtherRanges({ ...ranges, ...readSavedEvents() }, first, last), [known, ranges, first, last]);
  return { events: shown?.events, loadedAt: shown?.at, error, refresh };
}
