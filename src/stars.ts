import type { ChoreRecord } from './chores';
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
