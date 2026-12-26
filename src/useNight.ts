import { useEffect, useState } from 'react';
import type { Backend } from './backend';
import type { Night } from './night';
import { onThePi } from './wall';

const SCREEN = 'http://127.0.0.1:8477/night';
const AGAIN_MS = 60 * 60_000;
const AFTER_FAILURE_MS = 5 * 60_000;

/** Tells `wall-screen`, the program next to the browser. Plain text, because the browser asks no question first for that. */
async function tellScreen(night: Night) {
  const answer = await fetch(SCREEN, { method: 'POST', body: JSON.stringify(night), signal: AbortSignal.timeout(10_000) });
  if (!answer.ok) throw new Error(`The screen answered ${answer.status}.`);
}

/** The family's night hours. On the Pi it also passes them on: at the start, at each change and each hour. */
export function useNight(backend: Backend) {
  // undefined = not known yet.
  const [night, setNight] = useState<Night>();
  const [missed, setMissed] = useState(false);

  useEffect(() => backend.watchNight(setNight), [backend]);

  useEffect(() => {
    if (!night || !onThePi()) return;
    let timer = 0;
    let over = false;
    const run = async () => {
      const failed = await tellScreen(night).then(() => false, () => true);
      if (over) return;
      setMissed(failed);
      timer = window.setTimeout(run, failed ? AFTER_FAILURE_MS : AGAIN_MS);
    };
    void run();
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [night]);

  return { night, missed };
}
export type FamilyNight = ReturnType<typeof useNight>;
