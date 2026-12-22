import type { CalEvent } from '../functions/src/types';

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
