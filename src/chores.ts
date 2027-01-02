import { addDays, startOfWeek, toDate, toDay, type Day } from './dates';
import type { Person } from './lists';

type ChorePart = 'any' | 'morning' | 'afternoon' | 'evening';

export interface Chore {
  id: string;
  text: string;
  /** Empty = anyone. */
  people: string[];
  /** 'time' = at chore time: on each day with a chore time on the calendar, and on no other day (owner, 2026-12-31). */
  when: 'once' | 'days' | 'week' | 'time';
  /** For 'once'. Null = no date. */
  date: Day | null;
  /** For 'days': 0 is Sunday. */
  days: number[];
  part: ChorePart;
  /** 0 to 3, for each child who does it. */
  stars: number;
  /** The day it was made or its days were changed. Earlier dates were never missed. */
  from: Day;
  /** For 'once': who finished it, and when. The log is loaded for two weeks only. */
  finishedBy: Record<string, Day>;
  createdAt: number;
}

/** As it is in Firestore. A chore made before 2026-12-22 has `who`, `repeat` and `doneOn` until someone edits it. */
export type StoredChore = Pick<Chore, 'id' | 'text' | 'createdAt'> & Partial<Chore> & {
  who?: string; repeat?: 'once' | 'daily' | 'weekly'; doneOn?: Day | null;
};

/** One finished or skipped date of a chore, for one person. Also a bonus star, a week's reward that was given, a routine on one day,
 * or a person's day off. */
export interface ChoreRecord {
  id: string;
  /** The ID of the chore or routine. Empty for all others. */
  choreId: string;
  /** Whose check it is: a person, or ANYONE. */
  person: string;
  /** Who did it. */
  by: string[];
  due: Day | null;
  doneOn: Day;
  state: 'done' | 'skipped' | 'bonus' | 'rewarded' | 'routine' | 'off';
  /** For a routine: the steps that its stars need, and the ones that are done. */
  need?: string[];
  checked?: Record<string, true>;
  /** As they were at the check, so changing a chore later changes nothing that was earned. Missing before 2026-12-22. */
  stars?: number;
  /** A parent marked it afterwards in the week report, for a chore day that was over. */
  corrected?: true;
  text: string;
  at: number;
}

export const ANYONE = 'any';
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
/** Monday to Friday together follow the school calendar of each child. Any other choice does not. */
export const SCHOOL_DAYS = [1, 2, 3, 4, 5];
export const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((n) => b.includes(n));

export type HasSchool = (person: string, day: Day) => boolean;
/** Does the calendar have a chore time on this day? The app knows this for the days that it has loaded. */
export type IsChoreDay = (day: Day) => boolean;
/** `isStarted` = something is saved for this day. It stays when a parent adds "no school" later. */
export const isOnDay = (days: number[], person: string, day: Day, hasSchool: HasSchool, isStarted: boolean) =>
  days.includes(toDate(day).getDay()) && (isStarted || !sameDays(days, SCHOOL_DAYS) || hasSchool(person, day));

export const PARTS: [ChorePart, string][] = [['any', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];

/** Chores and stars count from Monday. The calendar starts on Sunday. */
export const choreWeek = (day: Day): Day => addDays(startOfWeek(addDays(day, -1)), 1);

export function readChore(stored: StoredChore, people: Person[]): Chore {
  const { id, text, createdAt } = stored;
  if (stored.when) {
    return {
      id, text, createdAt, when: stored.when, people: stored.people ?? [], date: stored.date ?? null, days: stored.days ?? [],
      part: stored.part ?? 'any', stars: stored.stars ?? 1, from: stored.from ?? toDay(new Date(createdAt)), finishedBy: stored.finishedBy ?? {},
    };
  }
  const name = stored.who?.trim() ?? '';
  const person = people.find((p) => p.name.toLowerCase() === name.toLowerCase());
  const when = stored.repeat === 'daily' ? 'days' : stored.repeat === 'weekly' ? 'week' : 'once';
  return {
    id, createdAt, when, date: null, part: 'any', stars: 1, from: toDay(new Date(createdAt)),
    text: name && !person ? `${name}: ${text}` : text,
    people: person ? [person.id] : [],
    days: when === 'days' ? EVERY_DAY : [],
    finishedBy: { ...(when === 'once' && stored.doneOn && { [person?.id ?? ANYONE]: stored.doneOn }), ...stored.finishedBy },
  };
}

/** Who has a check of their own. If everyone on it was removed, the chore is for anyone. */
export function checksOf(chore: Chore, people: Person[]): string[] {
  const here = chore.people.filter((id) => people.some((p) => p.id === id && !p.removed));
  return here.length ? here : [ANYONE];
}

export const isFinished = (chore: Chore, people: Person[]) =>
  chore.when === 'once' && checksOf(chore, people).every((id) => chore.finishedBy[id]);

/** Made from its parts, so the same check on two devices writes one record. */
export const recordId = (chore: Chore, person: string, due: Day | null) =>
  `${chore.id}_${person}_${chore.when === 'once' ? 'once' : due}`;

const offId = (person: string, day: Day) => `off_${person}_${day}`;
/** "Skip today": the screen hides all tasks of this person until midnight. */
export const offRecord = (person: string, day: Day): ChoreRecord =>
  ({ id: offId(person, day), choreId: '', person, by: [], due: day, doneOn: day, state: 'off', stars: 0, text: '', at: Date.now() });
export const isOff = (person: string, day: Day, log: Map<string, ChoreRecord>) => log.has(offId(person, day));

export interface Turn { chore: Chore; person: string; due: Day | null; done: boolean; late: boolean; by: string[] }

/** What this person sees for this chore today, or null. */
export function turnFor(chore: Chore, person: string, today: Day, log: Map<string, ChoreRecord>, hasSchool: HasSchool = () => true, isChoreDay: IsChoreDay = () => false): Turn | null {
  const turn = (due: Day | null, done: boolean): Turn => ({
    chore, person, due, done, late: chore.when !== 'week' && due !== null && due < today,
    by: log.get(recordId(chore, person, due))?.by ?? [],
  });
  // A chore that was not done on its chore day is missed, and never late: the next chore day starts clean.
  if (chore.when === 'time') {
    if (!isChoreDay(today) || isOff(person, today, log)) return null;
    const state = log.get(recordId(chore, person, today))?.state;
    return state === 'skipped' ? null : turn(today, state === 'done');
  }
  if (chore.when === 'once') {
    const finished = chore.finishedBy[person];
    if (finished) return finished === today ? turn(chore.date, true) : null;
    return chore.date && chore.date > today ? null : turn(chore.date, false);
  }
  const due = chore.when === 'week' ? choreWeek(today) : lastDate(chore, today, (day) => isOnDay(chore.days, person, day, hasSchool, log.has(recordId(chore, person, day))));
  if (!due) return null;
  const record = log.get(recordId(chore, person, due));
  // A date that was skipped with the full day is not late afterwards. A chore for the week has other days.
  if (!record) return chore.when === 'days' && isOff(person, due, log) ? null : turn(due, false);
  return record.state === 'done' && record.doneOn === today ? turn(due, true) : null;
}

/** The newest date up to today. An older one that was missed gives way to it, so nothing piles up. */
function lastDate(chore: Chore, today: Day, isOn: (day: Day) => boolean): Day | null {
  for (let back = 0; back < 7; back++) {
    const day = addDays(today, -back);
    if (day < chore.from) return null;
    if (isOn(day)) return day;
  }
  return null;
}

/** The turns of one person today: one for each chore that they check and that is due. */
export const turnsFor = (chores: Chore[], people: Person[], person: string, today: Day, log: Map<string, ChoreRecord>, hasSchool?: HasSchool, isChoreDay?: IsChoreDay) =>
  chores.filter((c) => checksOf(c, people).includes(person)).flatMap((c) => turnFor(c, person, today, log, hasSchool, isChoreDay) ?? []);

/** On the chore board: a chore for chore time, and a one-time task with the date of today. All others are for the day, with no time. */
export const isForChoreTime = (turn: Turn, today: Day) => turn.chore.when === 'time' || (turn.chore.when === 'once' && turn.chore.date === today);

/** Its place in PARTS. */
export const partNow = (now: Date) => (now.getHours() < 12 ? 1 : now.getHours() < 17 ? 2 : 3);
export const isLater = (turn: Turn, now: Date) =>
  !turn.late && PARTS.findIndex(([part]) => part === turn.chore.part) > partNow(now);

/** Late first, then now, then later. Finished ones keep their place, so nothing moves under a finger. */
export const inOrder = (now: Date) => (a: Turn, b: Turn) =>
  Number(b.late) - Number(a.late) || Number(isLater(a, now)) - Number(isLater(b, now)) || a.chore.createdAt - b.chore.createdAt;
