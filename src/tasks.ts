import { ANYONE, checksOf, isOff, turnFor, type Chore, type ChoreRecord, type HasSchool, type IsChoreDay } from './chores';
import type { Day } from './dates';
import type { Person } from './lists';
import { routinesFor, type Routine } from './routines';

export interface Tasks { chores: Chore[]; routines: Routine[]; people: Person[]; log: Map<string, ChoreRecord>; hasSchool: HasSchool; isChoreDay?: IsChoreDay }

/** The number on "3 tasks left today": what Tasks shows for `only`, or for everyone. A chore of two people counts two times, and a routine one time. */
export function countTasks({ chores, routines, people, log, hasSchool, isChoreDay }: Tasks, only: Person | null, today: Day): { left: number; all: number } {
  const present = people.filter((p) => !p.removed && (!only || p.id === only.id)).map((p) => p.id);
  const done = [...present.filter((id) => !isOff(id, today, log)), ANYONE].flatMap((person) => doneFor({ chores, routines, people, log, hasSchool, isChoreDay }, person, today));
  return { left: done.filter((d) => !d).length, all: done.length };
}

const doneFor = ({ chores, routines, people, log, hasSchool, isChoreDay }: Tasks, person: string, today: Day) => [
  ...chores.filter((c) => checksOf(c, people).includes(person)).flatMap((c) => turnFor(c, person, today, log, hasSchool, isChoreDay) ?? []).map((t) => t.done),
  ...routinesFor(routines, person, today, log, hasSchool).map((t) => t.full),
];

/** The tasks of one child today, the done ones first: a star for each on the medal. A task for "Anyone" is not theirs, and a skipped day has none. */
export const tasksOf = (tasks: Tasks, child: string, today: Day): boolean[] =>
  isOff(child, today, tasks.log) ? [] : doneFor(tasks, child, today).sort((a, b) => Number(b) - Number(a));
/** More tasks than this are a number on the medal, and not a row of stars. */
export const MAX_SLOTS = 6;

export const tasksText = ({ left, all }: { left: number; all: number }) =>
  all === 0 ? null : left === 0 ? 'All tasks done' : `${left} ${left === 1 ? 'task' : 'tasks'} left today`;
