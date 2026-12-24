import { freeName } from '../functions/src/types';
import { addDays, daysFrom, type Day } from './dates';

/** A meal that the family makes. `removed` hides it from the choices and keeps the name for its dinners. */
/** `autoName` = the app made the name from a link, so the recipe reader may give a better one. */
export interface Meal { id: string; name: string; link: string; removed: boolean; createdAt: number; autoName?: boolean }

/** The ID is the day, so a day cannot have two dinners. */
export interface Dinner {
  id: Day;
  /** The same as the ID, because Firestore cannot search a range of IDs as simply. */
  day: Day;
  /** Empty for a fixed choice. */
  mealId: string;
  name: string;
}

export const FIXED_CHOICES = ['Leftovers', 'Eating out'];
/** How long a past dinner still shows on its day. */
const PAST_DAYS = 60;

export const dinnersFrom = (today: Day) => addDays(today, -PAST_DAYS);
export const planDays = (today: Day) => daysFrom(today, 14);

const key = (name: string) => name.trim().toLowerCase();
export const sameName = (a: string, b: string) => key(a) === key(b);
export const byName = (a: Meal, b: Meal) => a.name.localeCompare(b.name);

/** The meals to choose from while a person types. */
export const matching = (meals: Meal[], typed: string) => meals.filter((m) => !m.removed && key(m.name).includes(key(typed))).sort(byName);

/** A meal that got a new name has it on all its dinners. */
export const dinnerName = (dinner: Dinner, meals: Meal[]) => meals.find((m) => m.id === dinner.mealId)?.name ?? dinner.name;

/** The change that moves a dinner. If the new day has one already, the two change places. */
export function moved(dinners: Map<Day, Dinner>, from: Day, to: Day): { save: Dinner[]; remove: Day[] } {
  const [dinner, other] = [dinners.get(from), dinners.get(to)];
  if (!dinner || from === to) return { save: [], remove: [] };
  const on = (d: Dinner, day: Day) => ({ ...d, id: day, day });
  return other ? { save: [on(dinner, to), on(other, from)], remove: [] } : { save: [on(dinner, to)], remove: [from] };
}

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
