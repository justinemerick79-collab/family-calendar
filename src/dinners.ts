import { addDays, daysFrom, type Day } from './dates';

/** A meal that the family makes. `removed` hides it from the choices and keeps the name for its dinners. */
export interface Meal { id: string; name: string; link: string; removed: boolean; createdAt: number }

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

/** "example.com" for a link that the app saved. */
export const siteOf = (link: string) => (URL.canParse(link) ? new URL(link).hostname.replace(/^www\./, '') : link);
