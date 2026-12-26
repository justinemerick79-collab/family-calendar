import type { Day } from './dates';

/** The finished steps of one dinner, on this device only. A new dinner takes the place of the last one. */
const KEY = 'family-calendar-cooking';
const KEEP_MS = 4 * 60 * 60_000;

export function readDone(day: Day, mealId: string): number[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved?.day === day && saved.mealId === mealId && Array.isArray(saved.done) && Date.now() - saved.at < KEEP_MS) return saved.done;
  } catch {
    // Unreadable or blocked storage means that no step is finished.
  }
  return [];
}

export function saveDone(day: Day, mealId: string, done: number[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ day, mealId, done, at: Date.now() }));
  } catch {
    // The ticks still work until the recipe closes.
  }
}

/** The step to show after someone ticks step `i`: the next open one, or none when nothing after it is open. */
export function nextOpen(done: number[], i: number, count: number): number | undefined {
  for (let n = i + 1; n < count; n++) if (!done.includes(n)) return n;
  return undefined;
}
