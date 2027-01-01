import { checksOf, choreWeek, isForChoreTime, isOff, isOnDay, recordId, turnFor, type Chore, type ChoreRecord, type HasSchool, type IsChoreDay } from './chores';
import type { Person } from './lists';
import { addDays, daysFrom, type Day } from './dates';
import { isFull } from './routines';

/** A child's weekly reward and its price in stars, from one Monday on, until a newer one starts. So an old week keeps the goal that it had. */
export interface Goal {
  /** Made from the person and the Monday, so a week has one goal. */
  id: string;
  personId: string;
  from: Day;
  /** 0 = none yet, which happens when stars are paused first. */
  stars: number;
  /** Empty = only count the stars. */
  reward: string;
  paused: boolean;
}

export const goalId = (person: string, week: Day) => `${person}_${week}`;
/** One reward for each week, also when two phones tap it. */
export const rewardId = (person: string, week: Day) => `reward_${person}_${week}`;

export const goalFor = (goals: Goal[], person: string, week: Day): Goal | undefined =>
  goals.filter((g) => g.personId === person && g.from <= week).sort((a, b) => b.from.localeCompare(a.from))[0];

/** What gave this child stars in the week, newest first. */
export const starLines = (records: ChoreRecord[], person: string, week: Day) =>
  records
    .filter((r) => (r.state === 'done' || r.state === 'bonus' || (r.state === 'routine' && isFull(r))) && r.by.includes(person) && (r.stars ?? 0) > 0 && week <= r.doneOn && r.doneOn < addDays(week, 7))
    .sort((a, b) => b.at - a.at);

/** Always counted from the records. A saved total could become wrong. */
const count = (records: ChoreRecord[]) => records.reduce((sum, r) => sum + (r.stars ?? 0), 0);
export const weekTotal = (records: ChoreRecord[], person: string, week: Day) => count(starLines(records, person, week));
export const starsByDay = (records: ChoreRecord[], person: string, week: Day) => {
  const lines = starLines(records, person, week);
  return daysFrom(week, 7).map((day) => ({ day, stars: count(lines.filter((r) => r.doneOn === day)) }));
};

/** The goal of a week whose reward was earned and not given, or null. */
export function rewardOwed(records: ChoreRecord[], goals: Goal[], person: string, week: Day): Goal | null {
  const goal = goalFor(goals, person, week);
  if (!goal || goal.paused || goal.stars === 0 || !goal.reward || weekTotal(records, person, week) < goal.stars) return null;
  return records.some((r) => r.id === rewardId(person, week)) ? null : goal;
}

/** The bonus numbers of one child. 0 or nothing = no bonus. */
export interface Bonuses { allDone?: number; weekBonus?: number }
/** Firestore `settings/stars`. */
export interface StarSettings { children: Record<string, Bonuses> }
export const MAX_BONUS = 10;
const bonusNumber = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? Math.min(value, MAX_BONUS) : 0);
export function readStars(data: unknown): StarSettings {
  const children = (data as { children?: unknown } | undefined)?.children;
  if (!children || typeof children !== 'object') return { children: {} };
  return {
    children: Object.fromEntries(Object.entries(children as Record<string, Bonuses | null>).map(([id, b]) => [id, { allDone: bonusNumber(b?.allDone), weekBonus: bonusNumber(b?.weekBonus) }])),
  };
}

/** Made from the child and the day or the week, so two devices give one bonus. */
const allDoneId = (child: string, day: Day) => `allDone_${child}_${day}`;
const weekBonusId = (child: string, week: Day) => `weekBonus_${child}_${week}`;
export const allDoneStars = (log: Map<string, ChoreRecord>, child: string, day: Day) => log.get(allDoneId(child, day))?.stars ?? 0;

export interface BonusFacts {
  chores: Chore[]; people: Person[]; log: Map<string, ChoreRecord>; settings: StarSettings;
  hasSchool: HasSchool; isChoreDay: IsChoreDay; today: Day;
  /** The children whose stars are paused. */
  paused: string[];
}

/** All chores of the child on the chore board are done today. A skipped chore is not open, and a child who skips the day has none. */
function allDone({ chores, people, log, hasSchool, isChoreDay, today }: BonusFacts, child: string): boolean {
  if (!isChoreDay(today)) return false;
  const turns = chores.filter((c) => checksOf(c, people).includes(child))
    .flatMap((c) => turnFor(c, child, today, log, hasSchool, isChoreDay) ?? []).filter((t) => isForChoreTime(t, today));
  return turns.length > 0 && turns.every((t) => t.done);
}

/** All daily tasks of the child for Monday to Sunday are done, and were marked in that week. A task "On days" or "Any time this week" is a daily task. */
function weekDone({ chores, people, log, hasSchool, today }: BonusFacts, child: string): boolean {
  const week = choreWeek(today);
  const end = addDays(week, 7);
  const states = chores.filter((c) => (c.when === 'days' || c.when === 'week') && checksOf(c, people).includes(child)).flatMap((chore) => {
    const days = chore.when === 'week' ? [week] : daysFrom(week, 7).filter((day) =>
      day >= chore.from && !isOff(child, day, log) && isOnDay(chore.days, child, day, hasSchool, log.has(recordId(chore, child, day))));
    return days.map((day) => log.get(recordId(chore, child, day))).filter((r) => r?.state !== 'skipped').map((r) => r?.state === 'done' && r.doneOn < end);
  });
  return states.length > 0 && states.every(Boolean);
}

/** The bonus records to save and to remove, so that they follow the checks of today and of this week. What was given on an earlier day stays. */
export function bonusChanges(facts: BonusFacts): { save: ChoreRecord[]; remove: ChoreRecord[] } {
  const { people, log, settings, today, paused } = facts;
  const week = choreWeek(today);
  const save: ChoreRecord[] = [];
  const remove: ChoreRecord[] = [];
  people.filter((p) => p.kind === 'child' && !p.removed).forEach(({ id }) => {
    const numbers = paused.includes(id) ? {} : settings.children[id] ?? {};
    const follow = (recordId: string, stars: number, earned: boolean, due: Day, text: string) => {
      const has = log.get(recordId);
      // The number at the time of the bonus stays: a later change of the number changes nothing that was earned.
      if (earned && stars > 0 && !has) save.push({ id: recordId, choreId: '', person: id, by: [id], due, doneOn: today, state: 'bonus', stars, text, at: Date.now() });
      if (has && !earned) remove.push(has);
    };
    follow(allDoneId(id, today), numbers.allDone ?? 0, allDone(facts, id), today, 'All chores done');
    follow(weekBonusId(id, week), numbers.weekBonus ?? 0, weekDone(facts, id), week, 'All daily tasks of the week');
  });
  return { save, remove };
}
