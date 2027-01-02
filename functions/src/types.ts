// Shared with the app (src/ imports from here). Keep this file free of imports.

export type SimpleRepeat = 'daily' | 'weekly' | 'monthly' | 'yearly';
/** A pattern that the form can show. The first date of the event gives the rest, such as the day of the month. */
export interface RepeatRule {
  unit: SimpleRepeat;
  /** 2 = every other week. 1 to 99. */
  every: number;
  /** Weekly only: 0 = Sunday, in order. The first date is always on one of them. */
  days?: number[];
  /** Monthly: "second Thursday", "last Thursday" or "last day". None = the same day of the month. Yearly: only "last day", in February, for a birthday on February 29. */
  on?: 'weekday' | 'last-weekday' | 'last-day';
  /** The last day for the family (YYYY-MM-DD), or a number of times. Never both. */
  until?: string;
  count?: number;
}
/** 'custom' = a pattern the app shows but does not change. */
export type Repeat = 'none' | RepeatRule | 'custom';

/** How many days before an event the family sees it in "Coming up". 'all' = from now on. */
export type Remind = 7 | 14 | 30 | 'all';
/** The year of birth, or 'yes' if nobody typed it. */
export type Birthday = number | 'yes';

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
  remind?: Remind;
  /** Set = this is a birthday, made with its own form. */
  birthday?: Birthday;
  /** Set = a chore time: the time when the family does the chores of that day. The chores are not in the event. */
  list?: 'chores';
  repeat: Repeat;
  /** Set by the app for an event of a linked calendar, which nobody can change. */
  linked?: Linked;
}
/** `who` = the people who can say that they do not go, or only 'family'. `out` = those who did. `hasMoved` = since then. */
interface Linked { calendar: string; name: string; key: string; who: string[]; out: string[]; hasMoved: boolean }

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
  /** null = no reminder. Leave out to keep it, as for the people. */
  remind?: Remind | null;
  birthday?: Birthday;
  /** Only a new event gets it. A save never removes it. */
  list?: 'chores';
  /** Leave out to keep the event's repeat rule as it is. */
  repeat?: 'none' | RepeatRule | SimpleRepeat;
}

export interface SaveRequest {
  id: string;
  /** True for a new event; the app picks the id, so a retried save cannot make a second copy. */
  isNew: boolean;
  draft: EventDraft;
}

/** `isPublic` = most schools and offices are closed. */
export interface Holiday { day: string; name: string; isPublic: boolean }

/** One entry of a school's calendar. `to` is its last day. */
export interface SchoolDate { title: string; from: string; to: string }

/** An event from the calendar link of a club or a team. `key` stays the same when the event moves. All-day times are as in CalEvent. */
export interface LinkedEvent { key: string; title: string; allDay: boolean; start: string; end: string; location: string; notes: string }
/** `isCut` = there are more than the app shows. `byTime` = the calendar has no fixed IDs, so a moved event is a new one; null = not known, because it was empty until now. */
export interface LinkedAnswer { events: LinkedEvent[]; isCut: boolean; byTime: boolean | null }

/** `near` is the family's town. */
export interface PlaceSearch { text: string; near?: { latitude: number; longitude: number } }
/** `hasName` = a business or a sight. For a plain address, the name is only its first line. */
export interface Place { id: string; name: string; area: string; hasName: boolean }

/** The groups of the recipe bank, in the order of the screen. The reader picks one, and a parent can change it. */
export const RECIPE_GROUPS = [['breakfast', 'Breakfast'], ['mains', 'Mains'], ['sides', 'Sides'], ['soups', 'Soups and salads'], ['baking', 'Baking and desserts'], ['snacks', 'Snacks and drinks'], ['other', 'Other']] as const;
export type RecipeGroup = (typeof RECIPE_GROUPS)[number][0];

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

/** An idea for a meal from Claude: a name, one line about it, and how long it takes. */
export interface Idea { name: string; line: string; minutes: number | null }
/** A recipe that Claude wrote. Nothing is saved until a parent taps "Save recipe". */
export interface Written { name: string; group: RecipeGroup; recipe: ReadRecipe }
/** What the family asks Claude for (owner, 2027-01-01). Only these words go to Claude: `ask` is the request, `have` is what is in the house,
 * `change` is what must be different. Never a name of the family, the calendar or the town. */
export type IdeasRequest = { day: string; ask: string; have: string; change?: string } & ({ job: 'ideas'; before?: string[] } | { job: 'write'; idea: Idea } | { job: 'change'; written: Written });
export type IdeasAnswer = { ideas: Idea[] } | { written: Written } | { problem: string };
export const MAX_ASK = 300;
export const MAX_HAVE = 600;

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
