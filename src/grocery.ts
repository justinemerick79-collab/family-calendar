import type { CalEvent } from '../functions/src/types';
import { addDays, eventDays, format, type Day } from './dates';

/** `list` = the ID of its list. With none, or with a list that is gone, it is in "Items we need". */
export interface Grocery { id: string; text: string; done: boolean; createdAt: number; list?: string | null }

/** `event` is the ID of an event in Google Calendar. The event itself knows nothing of the list. */
interface Run { event: string; day: Day }
export interface GroceryList {
  id: string;
  /** Empty = the run made this list, so its name comes from the day of the run. */
  name: string;
  /** Its last day. */
  ends: Day;
  createdAt: number;
  /** Items that came to "Items we need" after this are new for the run. */
  seenAt: number;
  run: Run | null;
}

/** An event, or one that was just saved. */
export type RunTime = Pick<CalEvent, 'id' | 'allDay' | 'start' | 'end' | 'timeZone'>;

export const NEEDS = 'Items we need';
const DAYS = 7;
export const endOf = (today: Day) => addDays(today, DAYS);

export const shortDay = (day: Day) => format(day, { weekday: 'short', month: 'short', day: 'numeric' });
export const runName = (day: Day) => `Grocery run, ${shortDay(day)}`;
export const listName = (list: GroceryList | null) => (!list ? NEEDS : list.name || (list.run ? runName(list.run.day) : 'Grocery list'));

/** What is in a list, or with null in "Items we need": still to buy first, then oldest first. */
export const itemsIn = (list: GroceryList | null, items: Grocery[], lists: GroceryList[]): Grocery[] =>
  items
    .filter((i) => (list ? i.list === list.id : !lists.some((l) => l.id === i.list)))
    .sort((a, b) => Number(a.done) - Number(b.done) || a.createdAt - b.createdAt);

export const openIn = (...of: Parameters<typeof itemsIn>) => itemsIn(...of).filter((i) => !i.done);

/** What somebody added after the run was planned. Items that were left out on purpose are not new. */
export const newFor = (list: GroceryList, items: Grocery[], lists: GroceryList[]): Grocery[] =>
  list.run ? openIn(null, items, lists).filter((i) => i.createdAt > list.seenAt) : [];

const NAMED = 3;
/** "2 new items: Eggs, Rice". */
export function newText(items: Grocery[]): string {
  const more = items.length - NAMED;
  return `${items.length} new item${items.length === 1 ? '' : 's'}: ${items.slice(0, NAMED).map((i) => i.text).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
}

const plain = (text: string) => text.trim().toLowerCase();
/** The other list that has this item, still to buy. Undefined = none, null = "Items we need". */
export function alsoIn(text: string, here: GroceryList | null, items: Grocery[], lists: GroceryList[]): GroceryList | null | undefined {
  const found = items.map((i) => ({ i, list: lists.find((l) => l.id === i.list) ?? null }))
    .find(({ i, list }) => !i.done && plain(i.text) === plain(text) && list?.id !== here?.id);
  return found?.list;
}

/** A list with a run ends the day after it. The days are those of the time zone of the event: with their own days, a phone on a trip and the wall would change the list back and forth. */
export function runDays(event: RunTime): { day: Day; ends: Day } {
  if (event.allDay || !event.timeZone) {
    const { first, last } = eventDays(event);
    return { day: first, ends: addDays(last, 1) };
  }
  const zone = new Intl.DateTimeFormat('en-CA', { timeZone: event.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const start = Date.parse(event.start);
  // One that ends at midnight does not count on the next day.
  return { day: zone.format(start), ends: addDays(zone.format(Math.max(start, Date.parse(event.end) - 1)), 1) };
}

/** What a list must save because its run is on another day now, or null. */
export function followRun(list: GroceryList, event: RunTime): Pick<GroceryList, 'run' | 'ends'> | null {
  const { day, ends } = runDays(event);
  return !list.run || (list.run.day === day && list.ends === ends) ? null : { run: { ...list.run, day }, ends };
}

export const hasEnded = (list: GroceryList, today: Day) => list.ends < today;
