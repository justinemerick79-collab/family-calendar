// Shared with the app (src/ imports from here). Keep this file free of imports.

type SimpleRepeat = 'daily' | 'weekly' | 'monthly' | 'yearly';
/** 'custom' = a pattern the app shows but does not change. */
export type Repeat = 'none' | SimpleRepeat | 'custom';

export interface CalEvent {
  id: string;
  /** Set on one occurrence of a repeating event: the id of the whole series. */
  seriesId?: string;
  title: string;
  allDay: boolean;
  /** All-day: YYYY-MM-DD, end exclusive (as Google stores it). Timed: ISO date-time with offset. */
  start: string;
  end: string;
  timeZone?: string;
  location: string;
  notes: string;
  /** Google event color '1'-'11'; absent = the calendar's own color. */
  colorId?: string;
  /** IDs of family members; absent = the whole family. */
  people?: string[];
  repeat: Repeat;
}

export interface EventDraft {
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  timeZone: string;
  location: string;
  notes: string;
  colorId: string | null;
  /** Empty = the whole family. Leave out to keep the event's people: an older copy of the app does not send them. */
  people?: string[];
  /** Leave out to keep the event's repeat rule as it is. */
  repeat?: 'none' | SimpleRepeat;
}

export interface SaveRequest {
  id: string;
  /** True for a new event; the app picks the id, so a retried save cannot make a second copy. */
  isNew: boolean;
  draft: EventDraft;
}

/** `isPublic` = most schools and offices are closed. */
export interface Holiday { day: string; name: string; isPublic: boolean }

/** `line` is what the page says. `amount` and `name` are its parts, for the grocery list. */
interface Ingredient { group: string | null; line: string; amount: string | null; name: string }
interface Step { text: string; minutes: number | null }
/** `check` = the app could not find this on the page, so a person must look. */
export interface ReadRecipe {
  servings: string;
  ingredients: (Ingredient & { check?: boolean })[];
  steps: (Step & { check?: boolean })[];
  /** Empty for pasted text. */
  link: string;
}
/** A reading that nobody has checked yet. Its ID is the ID of the meal. */
export interface RecipeDraft { id: string; state: 'reading' | 'failed' | 'ready'; startedAt: number; problem?: string; recipe?: ReadRecipe }
/** Has a link or pasted text. `day` is today for the family, because the server does not know the time zone. */
export interface ReadRequest { mealId: string; day: string; link?: string; text?: string }

/** After this long, a reading has failed. The function stops itself a little earlier. */
export const READING_MS = 180_000;
export const MAX_PASTE = 30_000;

/** A new name for a meal. If another meal has it already, the site makes the difference. */
export function freeName(name: string, link: string, taken: string[]): string {
  const isTaken = (n: string) => taken.some((t) => t.trim().toLowerCase() === n.toLowerCase());
  const short = name.trim().slice(0, 60).trim();
  if (!isTaken(short)) return short;
  const site = (/^https?:\/\/(?:www\.)?([^/:?#]+)/i.exec(link)?.[1] ?? 'new').slice(0, 25);
  const next = (end: string) => `${short.slice(0, 57 - end.length)} (${end})`;
  for (let n = 1; ; n++) {
    const other = next(n === 1 ? site : `${site} ${n}`);
    if (!isTaken(other)) return other;
  }
}
