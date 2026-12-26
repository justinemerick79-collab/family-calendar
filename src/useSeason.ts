import { useLayoutEffect, useState } from 'react';
import type { Day } from './dates';
import { seasonOf } from './seasons';

const KEY = 'family-calendar-season';

/** The look of the season, or null while it is off on this device. The colors for `data-season` are in styles.css. */
export function useSeason(today: Day) {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== 'off');
  const season = on ? seasonOf(today) : null;

  // Before the paint, so that the plain colors never show first.
  useLayoutEffect(() => {
    if (season) document.documentElement.dataset.season = season;
    else delete document.documentElement.dataset.season;
  }, [season]);

  const choose = (next: boolean) => {
    setOn(next);
    try {
      localStorage.setItem(KEY, next ? 'on' : 'off');
    } catch {
      // It still works until the app closes.
    }
  };
  return { season, on, choose };
}
export type DeviceSeason = ReturnType<typeof useSeason>;
