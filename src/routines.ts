import { isOnDay, PARTS, partNow, type ChoreRecord, type HasSchool } from './chores';
import type { Day } from './dates';
import type { Person } from './lists';

/** Routines are hidden, not removed (owner, 2026-12-31): the parents use the wall, and nobody needs a reminder of a routine. The data stays.
 * The demo shows them with `&routines`, so that their tests still run. */
export const SHOW_ROUTINES = typeof location !== 'undefined' && import.meta.env.DEV && new URLSearchParams(location.search).has('routines');
const NO_ROUTINES: Routine[] = [];
/** The routines that the screens can use: none while they are hidden. */
export const shownRoutines = (routines: Routine[] | undefined) => (SHOW_ROUTINES ? routines : routines && NO_ROUTINES);

export interface Step {
  id: string;
  text: string;
  /** The drawing that a parent chose. Empty = the app picks one from the words. */
  picture: string;
}
/** Steps in a fixed order, for one part of the day. It is never overdue: the next day starts clean. */
export interface Routine {
  id: string;
  people: string[];
  part: 'morning' | 'afternoon' | 'evening';
  /** 0 is Sunday. */
  days: number[];
  steps: Step[];
  /** 0 to 3, for a child who did all steps. */
  stars: number;
  createdAt: number;
}

export const MAX_STEPS = 12;
/** A finished routine stays open for a moment, so that a wrong tap is easy to take back. */
const SETTLE_MS = 5000;
/** A child in the middle of a routine keeps it when the part of the day changes. */
const BUSY_MS = 10 * 60_000;

/** One routine of one person today. */
export interface RoutineTurn { routine: Routine; person: string; steps: (Step & { done: boolean })[]; full: boolean; at: number }

const routineRecordId = (routine: Routine, person: string, day: Day) => `${routine.id}_${person}_${day}`;
export const partName = (part: Routine['part']) => PARTS.find(([p]) => p === part)![1];

/** The record says which steps it needs, so a later change of the routine takes no star away. */
export const isFull = ({ need = [], checked = {} }: ChoreRecord) => need.length > 0 && need.every((id) => checked[id]);

const partIndex = (routine: Routine) => PARTS.findIndex(([part]) => part === routine.part);

/** The routines of a person today, in the order of the day, older first. */
export const routinesFor = (routines: Routine[], person: string, today: Day, log: Map<string, ChoreRecord>, hasSchool: HasSchool = () => true): RoutineTurn[] =>
  routines
    .filter((r) => r.people.includes(person) && isOnDay(r.days, person, today, hasSchool, Object.keys(log.get(routineRecordId(r, person, today))?.checked ?? {}).length > 0))
    .sort((a, b) => partIndex(a) - partIndex(b) || a.createdAt - b.createdAt)
    .map((routine) => {
      const record = log.get(routineRecordId(routine, person, today));
      const full = record !== undefined && isFull(record);
      // A finished routine stays finished today, also when a parent adds a step.
      const steps = full ? routine.steps.filter((s) => record.need!.includes(s.id)) : routine.steps;
      return { routine, person, full, at: record?.at ?? 0, steps: steps.map((s) => ({ ...s, done: Boolean(record?.checked?.[s.id]) })) };
    });

/** For this part of the day, or an earlier one that someone is still doing. */
export function isNow({ routine, full, at }: RoutineTurn, now: Date): boolean {
  const part = partIndex(routine);
  return part === partNow(now) || (part < partNow(now) && now.getTime() - at < (full ? SETTLE_MS : BUSY_MS));
}
export const isOpen = (turn: RoutineTurn, now: Date) => isNow(turn, now) && (!turn.full || now.getTime() - turn.at < SETTLE_MS);

const active = (routine: Routine, people: Person[]) => people.filter((p) => !p.removed && routine.people.includes(p.id));
export const namesOf = (routine: Routine, people: Person[]) => active(routine, people).map((p) => p.name).join(', ');

/** Everything in the record but its checks, which are saved one by one: two devices can each add one. */
export const routineRecord = (routine: Routine, person: string, today: Day): ChoreRecord => ({
  id: routineRecordId(routine, person, today), choreId: routine.id, person, by: [person], due: today, doneOn: today, state: 'routine',
  need: routine.steps.map((s) => s.id), stars: routine.stars, text: `${partName(routine.part)} routine`, at: Date.now(),
});

/** After a change of a routine: what today's records that are not finished need from now on. */
export const renewed = (routine: Routine, records: ChoreRecord[], today: Day): ChoreRecord[] =>
  records.filter((r) => r.choreId === routine.id && r.state === 'routine' && r.doneOn === today && !isFull(r))
    .map((r) => ({ ...routineRecord(routine, r.person, today), at: r.at }));
