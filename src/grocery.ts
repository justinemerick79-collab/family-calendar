import type { CalEvent, EventDraft } from '../functions/src/types';
import { addDays, eventDays, format, formatTime, formFromEvent, moveStart, newForm, pad, toDate, toDay, toDraft, toTime, type Day } from './dates';

/** `list` = the ID of its list. With none, or with a list that is gone, it is in "Items we need". */
export interface Grocery { id: string; text: string; done: boolean; createdAt: number; list?: string | null }

/** `event` is the ID of an event in Google Calendar. The event itself knows nothing of the list. */
interface Run {
  event: string;
  day: Day;
  /** When it starts, or only the day if it is all day. A run from before 2026-12-30 has none until its event is read. */
  start?: string;
}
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

/** A list that is over. The ID is the ID of the list, so two devices that end it make one. */
export interface ArchivedList {
  id: string;
  name: string;
  /** Of its run, or its last day. */
  day: Day;
  endedAt: number;
  hadRun: boolean;
  items: { text: string; bought: boolean }[];
}

/** An event, or one that was just saved. */
export type RunTime = Pick<CalEvent, 'id' | 'allDay' | 'start' | 'end' | 'timeZone'>;

export const NEEDS = 'Items we need';
const DAYS = 7;
export const endOf = (today: Day) => addDays(today, DAYS);

export const shortDay = (day: Day) => format(day, { weekday: 'short', month: 'short', day: 'numeric' });
const runName = (day: Day) => `Grocery run, ${shortDay(day)}`;
const nameOf = (list: GroceryList) => list.name || (list.run ? runName(list.run.day) : 'Grocery list');
const isTimed = (run: Run | null): run is Run & { start: string } => Boolean(run?.start?.includes('T'));
const timeOf = (run: Run | null) => (isTimed(run) ? `, ${formatTime(toTime(new Date(run.start)))}` : '');
/** Two runs on one day also have their time. */
export function listName(list: GroceryList | null, lists: GroceryList[] = []): string {
  if (!list) return NEEDS;
  const name = nameOf(list);
  return lists.some((l) => l.id !== list.id && nameOf(l) === name) ? name + timeOf(list.run) : name;
}
/** "Sat, Jan 2, 10 AM" */
export const runTime = (run: Run) => shortDay(run.day) + timeOf(run);
/** For the calendar, so that two stores on one day are not the same words. */
export const eventTitle = (list: GroceryList | null) => (list?.name ? `Grocery run: ${list.name}` : 'Grocery run');

const plain = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');
const isPlural = (one: string, more: string) =>
  more === `${one}s` || (/(s|x|z|ch|sh|o)$/.test(one) && more === `${one}es`) || (/[^aeiou]y$/.test(one) && more === `${one.slice(0, -1)}ies`);
/** "egg" and "Eggs". Not "Eggs" and "Brown eggs": a wrong match would lose something that the family needs. */
export function isSame(a: string, b: string): boolean {
  const [one, other] = [plain(a), plain(b)];
  return one === other || isPlural(one, other) || isPlural(other, one);
}

const allIn = (list: GroceryList | null, items: Grocery[], lists: GroceryList[]) =>
  items.filter((i) => (list ? i.list === list.id : !lists.some((l) => l.id === i.list))).sort((a, b) => a.createdAt - b.createdAt);

/**
 * What is in a list, or with null in "Items we need": still to buy first, then oldest first.
 * Two phones can add the same item at the same moment. It shows one time, and is still to buy if one of the two is.
 */
export function itemsIn(list: GroceryList | null, items: Grocery[], lists: GroceryList[]): Grocery[] {
  const all = allIn(list, items, lists).sort((a, b) => Number(a.done) - Number(b.done));
  return all.filter((i, n) => all.findIndex((other) => isSame(other.text, i.text)) === n);
}

export const openIn = (...of: Parameters<typeof itemsIn>) => itemsIn(...of).filter((i) => !i.done);

/** The given items, with those that stand behind them in the same list. */
export function withCopies(chosen: Grocery[], items: Grocery[], lists: GroceryList[]): Grocery[] {
  const placeOf = (i: Grocery) => lists.find((l) => l.id === i.list) ?? null;
  return items.filter((i) => chosen.some((c) => c.id === i.id || (placeOf(c) === placeOf(i) && isSame(c.text, i.text))));
}

/** One line for each item, also after a move: what is there already does not come a second time. */
export function arrive(moved: Grocery[], to: GroceryList | null, items: Grocery[], lists: GroceryList[]): { moves: Grocery[]; gone: Grocery[] } {
  const there = openIn(to, items, lists).map((i) => i.text);
  const moves: Grocery[] = [];
  const gone: Grocery[] = [];
  // First one that is still to buy: the end of a list keeps an item as it is.
  for (const i of withCopies(moved, items, lists).sort((a, b) => Number(a.done) - Number(b.done))) {
    if (there.some((text) => isSame(text, i.text))) gone.push(i);
    else {
      there.push(i.text);
      moves.push(i);
    }
  }
  return { moves, gone };
}

/** What a typed word does. `here` = it is in the list. `take` = it comes from "Items we need", or the family still reads that it is needed. `other` = it is in this other list. */
export type Typed = { kind: 'here'; item: Grocery } | { kind: 'take'; item: Grocery } | { kind: 'other'; list: GroceryList } | { kind: 'new' };
/** `list` undefined = a list that is not saved yet. */
export function readTyped(text: string, list: GroceryList | null | undefined, items: Grocery[], lists: GroceryList[]): Typed {
  const same = (i: Grocery) => isSame(i.text, text);
  const here = list !== undefined && itemsIn(list, items, lists).find(same);
  if (here) return { kind: 'here', item: here };
  const needed = list !== null && openIn(null, items, lists).find(same);
  if (needed) return { kind: 'take', item: needed };
  const other = lists.find((l) => l.id !== list?.id && openIn(l, items, lists).some(same));
  return other ? { kind: 'other', list: other } : { kind: 'new' };
}

/** What somebody added after the run was planned. Items that were left out on purpose are not new. */
export function newFor(list: GroceryList, items: Grocery[], lists: GroceryList[]): Grocery[] {
  if (!list.run) return [];
  const mine = openIn(list, items, lists);
  return openIn(null, items, lists).filter((i) => i.createdAt > list.seenAt && !mine.some((m) => isSame(m.text, i.text)));
}

const NAMED = 3;
/** "2 new items: Eggs, Rice". */
export function newText(items: Grocery[]): string {
  const more = items.length - NAMED;
  return `${items.length} new item${items.length === 1 ? '' : 's'}: ${items.slice(0, NAMED).map((i) => i.text).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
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

/** The run of a list. The moment has one way to write it: Google and this app write other words for the same one. */
export const runOf = (event: RunTime): Run => ({ event: event.id, day: runDays(event).day, start: event.allDay ? event.start : new Date(event.start).toISOString() });

/** What a list must save because its run is at another time now, or null. */
export function followRun(list: GroceryList, event: RunTime): Pick<GroceryList, 'run' | 'ends'> | null {
  const run = runOf(event);
  const { ends } = runDays(event);
  return !list.run || (list.run.day === run.day && list.run.start === run.start && list.ends === ends) ? null : { run, ends };
}

export const hasEnded = (list: GroceryList, today: Day) => list.ends < today;

/** Only then can a person cross off items. One that is crossed off already shows that they are in the store, also if somebody moves the event. */
export function isShopping(list: GroceryList | null, items: Grocery[], now: Date): boolean {
  if (!list?.run) return false;
  const { start, day } = list.run;
  return (start?.includes('T') ? new Date(start) : toDate(start ?? day)) <= now || items.some((i) => i.list === list.id && i.done);
}

/** Those that are shopping now, then "Items we need", then the others. */
export function inOrder(items: Grocery[], lists: GroceryList[], now: Date): (GroceryList | null)[] {
  const isNow = (l: GroceryList) => isShopping(l, items, now);
  return [...lists.filter(isNow), null, ...lists.filter((l) => !isNow(l))];
}

/** "Start now": the event in this hour. A planned one keeps its length, people, store and notes; all day becomes one hour. */
export function startDraft(list: GroceryList | null, planned: CalEvent | null, now: Date, timeZone: string): EventDraft {
  const today = toDay(now);
  const time = `${pad(now.getHours())}:00`;
  const form = moveStart({ ...newForm(today, now), title: eventTitle(list) }, today, time);
  if (!planned) return toDraft(form, timeZone);
  const old = formFromEvent(planned);
  const { startDay, startTime, endDay, endTime } = old.allDay ? form : moveStart(old, today, time);
  return timesOnly(toDraft({ ...old, allDay: false, startDay, startTime, endDay, endTime }, timeZone));
}
/** A planned event with the time that it had. */
export const oldDraft = (planned: CalEvent, timeZone: string) => timesOnly(toDraft(formFromEvent(planned), planned.timeZone ?? timeZone));
/** Without a repeat or a reminder, a save leaves them as they are. */
function timesOnly({ repeat: _repeat, remind: _remind, ...draft }: EventDraft): EventDraft {
  return draft;
}

/** What is saved and removed when a list ends. What nobody bought needs no change: without its list it is in "Items we need". */
export function endOfList(list: GroceryList, items: Grocery[], lists: GroceryList[], endedAt: number): { archive: ArchivedList | null; removed: Grocery[]; back: number } {
  const mine = itemsIn(list, items, lists);
  const open = mine.filter((i) => !i.done);
  const { moves } = arrive(open, null, items, lists);
  return {
    archive: mine.length === 0 ? null : {
      id: list.id, name: listName(list), day: list.run?.day ?? list.ends, endedAt, hadRun: list.run !== null,
      items: mine.map((i) => ({ text: i.text, bought: i.done })),
    },
    removed: allIn(list, items, lists).filter((i) => !moves.includes(i)),
    back: open.length,
  };
}

const KEEP_DAYS = 365;
export const isTooOld = (list: ArchivedList, today: Day) => toDay(new Date(list.endedAt)) < addDays(today, -KEEP_DAYS);
