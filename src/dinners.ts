import { freeName, type RecipeGroup } from '../functions/src/types';
import { addDays, daysFrom, type Day } from './dates';

/** A meal that the family makes. `removed` hides it from the choices and keeps the name for its dinners. */
/** `autoName` = the app made the name from a link, so the recipe reader may give a better one. */
/** `group` = its place in the recipe bank. None = Other. `made` = Claude wrote it: 'new' until the family says that they cooked it. */
export interface Meal { id: string; name: string; link: string; removed: boolean; createdAt: number; autoName?: boolean; group?: RecipeGroup; made?: 'new' | 'cooked' }

/** On the screen a `Dinner` is a meal, and a `Meal` is a recipe (owner, 2027-01-01). The names in the code stay with the data. */
export type MealKind = 'breakfast' | 'lunch' | 'dinner' | 'other';
/** In the order of the day. */
export const KINDS: [MealKind, string][] = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['other', 'Other']];
export const kindName = (kind: MealKind) => KINDS.find(([k]) => k === kind)![1];

/** A planned meal. The ID has the day and the kind, so a day cannot have two dinners. */
export interface Dinner {
  /** The day for a dinner, which was the only kind until 2027-01-01. For the others the day and the kind: see `idOf`. */
  id: string;
  /** Firestore searches a range of days with this. */
  day: Day;
  /** None = dinner. */
  kind?: MealKind;
  /** Empty for a fixed choice and for words of your own, which are only for this day. */
  mealId: string;
  name: string;
}
export const kindOf = (dinner: Dinner): MealKind => dinner.kind ?? 'dinner';
export const idOf = (day: Day, kind: MealKind) => (kind === 'dinner' ? day : `${day}_${kind}`);
/** A dinner is saved with no kind, as before, so that a device with an older app reads it. */
export const toDinner = (day: Day, kind: MealKind, mealId: string, name: string): Dinner =>
  ({ id: idOf(day, kind), day, mealId, name, ...(kind !== 'dinner' && { kind }) });

const place = (dinner: Dinner) => KINDS.findIndex(([k]) => k === kindOf(dinner));
/** The meals of each day, in the order of the day. */
export function byDay(dinners: Dinner[]): Map<Day, Dinner[]> {
  const days = new Map<Day, Dinner[]>();
  [...dinners].sort((a, b) => place(a) - place(b)).forEach((d) => days.set(d.day, [...(days.get(d.day) ?? []), d]));
  return days;
}
/** The kind that a new meal of this day starts with: dinner is the common one. Null for a full day. */
export const freeKind = (planned: Dinner[]): MealKind | null =>
  (['dinner', 'breakfast', 'lunch', 'other'] as const).find((kind) => !planned.some((d) => kindOf(d) === kind)) ?? null;

export const FIXED_CHOICES = ['Leftovers', 'Eating out'];
const RECENT = 8;
/** The last words of their own that the family planned, such as "Pizza take out". They are not recipes, so the plan is their only memory. */
export function recentNames(dinners: Dinner[]): string[] {
  const names: string[] = [];
  [...dinners].sort((a, b) => b.day.localeCompare(a.day)).forEach(({ mealId, name }) => {
    if (!mealId && ![...FIXED_CHOICES, ...names].some((n) => sameName(n, name))) names.push(name);
  });
  return names.slice(0, RECENT);
}
export interface Choice { name: string; mealId?: string }
/** "Lately" in the form of a new meal (owner, 2027-01-01): the last different meals that were planned, the newest day first. The fixed choices fill free places.
 * A removed recipe is no choice. The form never lists all recipes: there can be hundreds. */
export function lately(dinners: Dinner[], meals: Meal[], count = 6): Choice[] {
  const found: Choice[] = [];
  const add = (choice: Choice) => found.length < count && !found.some((c) => sameName(c.name, choice.name)) && found.push(choice);
  [...dinners].sort((a, b) => b.day.localeCompare(a.day)).forEach((dinner) => {
    const meal = meals.find((m) => m.id === dinner.mealId);
    if (!meal?.removed) add(meal ? { name: meal.name, mealId: meal.id } : { name: dinner.name });
  });
  FIXED_CHOICES.forEach((name) => add({ name }));
  return found;
}
/** How long a past dinner still shows on its day. */
const PAST_DAYS = 60;

export const dinnersFrom = (today: Day) => addDays(today, -PAST_DAYS);
export const planDays = (today: Day) => daysFrom(today, 14);

const key = (name: string) => name.trim().toLowerCase();
export const sameName = (a: string, b: string) => key(a) === key(b);
export const byName = (a: Meal, b: Meal) => a.name.localeCompare(b.name);

/** A meal that got a new name has it on all its dinners. */
export const dinnerName = (dinner: Dinner, meals: Meal[]) => meals.find((m) => m.id === dinner.mealId)?.name ?? dinner.name;

/** The link to save, or null if it is not a web page. Other kinds, such as `javascript:`, could run code in the app. */
export function readLink(text: string): string | null {
  const link = text.trim();
  if (!link) return '';
  const full = /^https?:\/\//i.test(link) ? link : /^[a-z][\w+.-]*:(?!\d)/i.test(link) ? null : `https://${link}`;
  return full && URL.canParse(full) && new URL(full).hostname.includes('.') ? full : null;
}

/** Finds a link in what a person typed or pasted as a dinner. `rest` is the other text: some apps share a title with the link. */
export function linkIn(typed: string): { link: string; rest: string } | null {
  const found = /https?:\/\/\S+/i.exec(typed)?.[0] ?? /^\s*([\w-]+\.)+[a-z]{2,}\/\S+\s*$/i.exec(typed)?.[0];
  const link = found && readLink(found);
  return link ? { link, rest: typed.replace(found, '').replace(/\s+/g, ' ').trim() } : null;
}

/** A name until the recipe is read: "Chicken pho" for example.com/2024/chicken-pho-recipe/. */
export function nameFromLink(link: string, taken: string[]): string {
  const words = new URL(link).pathname.split('/').map((part) => part.replace(/\.\w+$/, '').replace(/%[\da-f]{2}/gi, ' ').split(/[-_+ ]+/).filter((w) => w && !/^(recipes?|\d+)$/i.test(w)).join(' '));
  const name = words.filter(Boolean).at(-1) ?? siteOf(link);
  return freeName(name.charAt(0).toUpperCase() + name.slice(1), link, [...taken, ...FIXED_CHOICES]);
}

/** "example.com" for a link that the app saved. */
export const siteOf = (link: string) => (URL.canParse(link) ? new URL(link).hostname.replace(/^www\./, '') : link);
