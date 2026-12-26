import type { CalEvent } from '../functions/src/types';
import { addDays, eventsOn, type Day } from './dates';

/** A temporary copy of recently shown events on this device, for when there is no wifi. Google Calendar stays the source. */
const KEY = 'family-calendar-events';
const MAX_RANGES = 8;

export type SavedRanges = Record<string, { events: CalEvent[]; at: number }>;

export function readSavedEvents(): SavedRanges {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

/**
 * The days from `first` to `last`, put together from other ranges that were loaded before. After midnight with no connection, nobody has
 * loaded the new week yet. Nothing if a day is missing, because an empty day must mean a free day.
 */
export function fromOtherRanges(ranges: SavedRanges, first: Day, last: Day): SavedRanges[string] | undefined {
  const newest = Object.entries(ranges).sort((a, b) => b[1].at - a[1].at);
  const events = new Map<string, { event: CalEvent; at: number }>();
  let at = Infinity;
  for (let day = first; day <= last; day = addDays(day, 1)) {
    const saved = newest.find(([range]) => range.slice(0, 10) <= day && day <= range.slice(11))?.[1];
    if (!saved) return undefined;
    at = Math.min(at, saved.at);
    // An event that was moved is in two copies, on two days. The newest is right.
    for (const event of eventsOn(saved.events, day)) if (saved.at > (events.get(event.id)?.at ?? 0)) events.set(event.id, { event, at: saved.at });
  }
  return { events: [...events.values()].map(({ event }) => event), at };
}

export function saveEvents(range: string, events: CalEvent[]) {
  const all = { ...readSavedEvents(), [range]: { events, at: Date.now() } };
  const newest = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_RANGES);
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(newest)));
  } catch {
    // Storage is full or blocked: the app only loses its offline copy.
  }
}

export const clearSavedEvents = () => localStorage.removeItem(KEY);
