import type { Day } from './dates';

/** The finished steps of one dinner and the ingredients that are ready (`got`), on this device only. A new dinner takes the place of the last one. */
export interface Ticks { done: number[]; got: number[] }
const KEY = 'family-calendar-cooking';
const KEEP_MS = 4 * 60 * 60_000;

export function readTicks(day: Day, mealId: string): Ticks {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved?.day === day && saved.mealId === mealId && Array.isArray(saved.done) && Date.now() - saved.at < KEEP_MS) return { done: saved.done, got: Array.isArray(saved.got) ? saved.got : [] };
  } catch {
    // Unreadable or blocked storage means that no step is finished.
  }
  return { done: [], got: [] };
}

export function saveTicks(day: Day, mealId: string, ticks: Ticks) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ day, mealId, ...ticks, at: Date.now() }));
  } catch {
    // The ticks still work until the recipe closes.
  }
}

/** The step to show after someone ticks step `i`: the next open one, or none when nothing after it is open. */
export function nextOpen(done: number[], i: number, count: number): number | undefined {
  for (let n = i + 1; n < count; n++) if (!done.includes(n)) return n;
  return undefined;
}
