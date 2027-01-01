import type { CalEvent } from '../functions/src/types';
import { ANYONE, checksOf, isForChoreTime, isOff, turnFor, type Chore, type ChoreRecord, type HasSchool, type IsChoreDay } from './chores';
import { format, formatTime, timeRange, toDay, toTime, type Day } from './dates';
import type { Person } from './lists';

/** A chore time is an event with a mark (owner, 2026-12-30): the time when the family does the chores of the day together. The chores are not in it. */
export const isChoreTime = (event: CalEvent) => event.list === 'chores';

/** The chore time that is on, from its start to its end. */
export const choreTimeAt = (events: CalEvent[], now: Date) =>
  events.find((e) => isChoreTime(e) && !e.allDay && Date.parse(e.start) <= now.getTime() && now.getTime() < Date.parse(e.end)) ?? null;

/** The chore times of the loaded days, the first one first. */
export const choreTimes = (events: CalEvent[]) =>
  events.filter((e) => isChoreTime(e) && !e.allDay).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
/** A day with a chore time is a chore day. Nothing else says so: the family plans them on the calendar. */
export const choreDays = (times: CalEvent[]) => new Set(times.map((e) => toDay(new Date(e.start))));

/** The chore time that is on, or the one that comes, in the loaded days. */
const nextChoreTime = (times: CalEvent[], now: Date) => times.find((e) => Date.parse(e.end) > now.getTime()) ?? null;
/** For a day with no chore time, and for the form. The app looks 7 days ahead. */
export function nextText(times: CalEvent[], now: Date): string {
  const next = nextChoreTime(times, now);
  if (!next) return 'No chore time in the next 7 days. Add one on the calendar.';
  const day = toDay(new Date(next.start));
  return `Next chore time: ${day === toDay(now) ? 'today' : format(day, { weekday: 'long' })}, ${timeRange(next)}`;
}
export const untilText = (on: CalEvent) => `Chore time until ${formatTime(toTime(new Date(on.end)))}`;

export interface ChoreCount { done: number; all: number }

/** What the chore board has today, for everyone. A chore of two people counts two times. A task for each day is not on the board. */
export function countChores(chores: Chore[], people: Person[], log: Map<string, ChoreRecord>, hasSchool: HasSchool, today: Day, isChoreDay: IsChoreDay): ChoreCount {
  const present = people.filter((p) => !p.removed && !isOff(p.id, today, log)).map((p) => p.id);
  const done = [...present, ANYONE].flatMap((person) =>
    chores.filter((c) => checksOf(c, people).includes(person)).flatMap((c) => turnFor(c, person, today, log, hasSchool, isChoreDay) ?? []).filter((t) => isForChoreTime(t, today)).map((t) => t.done));
  return { done: done.filter(Boolean).length, all: done.length };
}

/** Nothing to say when no chore is due. */
export const countText = (count: ChoreCount | null) => (count && count.all > 0 ? `${count.done} of ${count.all} done` : '');
