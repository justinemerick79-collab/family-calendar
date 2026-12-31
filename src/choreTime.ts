import type { CalEvent } from '../functions/src/types';
import { ANYONE, checksOf, isOff, turnFor, type Chore, type ChoreRecord, type HasSchool } from './chores';
import type { Day } from './dates';
import type { Person } from './lists';

/** A chore time is an event with a mark (owner, 2026-12-30): the time when the family does the chores of the day together. The chores are not in it. */
export const isChoreTime = (event: CalEvent) => event.list === 'chores';

/** The chore time that is on, from its start to its end. */
export const choreTimeAt = (events: CalEvent[], now: Date) =>
  events.find((e) => isChoreTime(e) && !e.allDay && Date.parse(e.start) <= now.getTime() && now.getTime() < Date.parse(e.end)) ?? null;

export interface ChoreCount { done: number; all: number }

/** The chores of today and the late ones, for everyone, as Tasks shows them. A chore of two people counts two times. Routines are not chores. */
export function countChores(chores: Chore[], people: Person[], log: Map<string, ChoreRecord>, hasSchool: HasSchool, today: Day): ChoreCount {
  const present = people.filter((p) => !p.removed && !isOff(p.id, today, log)).map((p) => p.id);
  const done = [...present, ANYONE].flatMap((person) =>
    chores.filter((c) => checksOf(c, people).includes(person)).flatMap((c) => turnFor(c, person, today, log, hasSchool) ?? []).map((t) => t.done));
  return { done: done.filter(Boolean).length, all: done.length };
}

/** Nothing to say when no chore is due. */
export const countText = (count: ChoreCount | null) => (count && count.all > 0 ? `${count.done} of ${count.all} done` : '');
