import { useCallback, useEffect, useRef, useState } from 'react';
import type { Backend } from './backend';
import { clearSavedWeather, readWeather, savedWeather, saveWeather, type Town, type Weather } from './forecast';

const FRESH_MS = 30 * 60_000;
/** Also the wait before a new try after a failure. */
const CHECK_MS = 5 * 60_000;

/** The family's town and its weather. With no town, nothing is asked. */
export function useWeather(backend: Backend) {
  // undefined = not known yet, null = no town.
  const [town, setTown] = useState<Town | null>();
  const [weather, setWeather] = useState<Weather | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (from: Town) => {
    const mine = ++latest.current;
    try {
      const fresh = readWeather(await backend.getWeather(from), Date.now());
      // The town has changed since.
      if (mine !== latest.current) return;
      saveWeather(from, fresh);
      setWeather(fresh);
      setFailed(false);
    } catch {
      // The last good weather stays; its age is on the screen.
      if (mine === latest.current) setFailed(true);
    }
  }, [backend]);

  useEffect(() => backend.watchTown(setTown), [backend]);

  useEffect(() => {
    if (town === undefined) return;
    latest.current++;
    setFailed(false);
    setWeather(town && savedWeather(town));
    if (!town) return clearSavedWeather();
    const run = () => {
      const age = Date.now() - (savedWeather(town)?.loadedAt ?? 0);
      if (document.visibilityState === 'visible' && (age >= FRESH_MS || age < 0)) void load(town);
    };
    run();
    const timer = setInterval(run, CHECK_MS);
    document.addEventListener('visibilitychange', run);
    addEventListener('online', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      removeEventListener('online', run);
    };
  }, [town, load]);

  return { town, weather, failed, again: useCallback(() => (town ? load(town) : Promise.resolve()), [town, load]) };
}
export type FamilyWeather = ReturnType<typeof useWeather>;
