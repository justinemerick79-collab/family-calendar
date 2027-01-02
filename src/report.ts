import { childrenOf } from './lists';
import { checksOf, isOff, recordId, type Chore, type ChoreRecord } from './chores';
import type { Day } from './dates';
import type { Person } from './lists';

/** 'open' = of today and not done yet. 'coming' = of a chore day after today. */
type LineState = 'done' | 'corrected' | 'missed' | 'skipped' | 'open' | 'coming';
export interface ReportLine { chore: Chore; state: LineState }
export interface ReportDay { day: Day; lines: ReportLine[] }
export interface ChildReport { child: Person; days: ReportDay[] }

/** A chore counts on a chore day: "At chore time", made on or before that day, or a one-time task with that date (owner, 2026-12-31). */
const isOn = (chore: Chore, day: Day) => (chore.when === 'time' ? chore.from <= day : chore.when === 'once' && chore.date === day);

function stateOf(chore: Chore, child: string, day: Day, today: Day, log: Map<string, ChoreRecord>): LineState {
  if (day > today) return 'coming';
  const record = log.get(recordId(chore, child, day));
  // A one-time task keeps its day on the chore. One that was marked on a later day was missed on its day.
  const done = chore.when === 'once' ? chore.finishedBy[child] === day : record?.state === 'done';
  if (done) return record?.corrected ? 'corrected' : 'done';
  // A parent chose it, so it does not count against the child.
  if ((chore.when === 'time' && record?.state === 'skipped') || isOff(child, day, log)) return 'skipped';
  return day === today ? 'open' : 'missed';
}

/**
 * For the allowance: each child, and each chore day of one week, with what was done. It is made new each time from the chores, the marks and
 * the calendar, so a chore that was deleted or a chore time that was removed is gone from it. A chore for "Anyone" is in no report.
 */
export function weekReport(chores: Chore[], people: Person[], log: Map<string, ChoreRecord>, choreDays: Day[], today: Day): ChildReport[] {
  const days = [...choreDays].sort();
  return childrenOf(people).sort((a, b) => a.createdAt - b.createdAt).map((child) => ({
    child,
    days: days.map((day) => ({
      day,
      lines: chores.filter((c) => isOn(c, day) && checksOf(c, people).includes(child.id)).sort((a, b) => a.createdAt - b.createdAt)
        .map((chore) => ({ chore, state: stateOf(chore, child.id, day, today, log) })),
    })),
  }));
}

const count = (lines: ReportLine[], ...states: LineState[]) => lines.filter((l) => states.includes(l.state)).length;
const chores = (n: number) => `${n} chore${n === 1 ? '' : 's'}`;

/** The first line of a child. A day to come is never missed, and the chores of today are open until midnight. */
export function resultText({ days }: ChildReport): string {
  const lines = days.flatMap((d) => d.lines);
  if (lines.length === 0) return 'No chores this week';
  // Also for a child whose first chore was made after the chore days that are over.
  if (count(lines, 'coming') === lines.length) return 'No chore day yet';
  const missed = count(lines, 'missed');
  if (missed > 0) return `${chores(missed)} missed`;
  const open = count(lines, 'open');
  if (open > 0) return `${chores(open)} left today`;
  return count(lines, 'coming') > 0 ? 'All chores done so far' : 'All chores done';
}

/** "3 of 3", or the reason why a day has no number. Skipped chores are not in the number. */
export function dayText({ day, lines }: ReportDay, today: Day): string {
  if (day > today) return 'not yet';
  if (lines.length === 0) return 'no chores';
  const all = lines.length - count(lines, 'skipped');
  if (all === 0) return 'skipped';
  return `${count(lines, 'done', 'corrected')} of ${all}${count(lines, 'open') > 0 ? ' so far' : ''}`;
}

/** A mark for a past chore day, made by a parent in the report. It gives the stars of the chore in the week of that day, and no bonus. */
export const correction = (chore: Chore, child: string, day: Day): ChoreRecord => ({
  id: recordId(chore, child, day), choreId: chore.id, person: child, by: [child], due: day, doneOn: day,
  state: 'done', stars: chore.stars, text: chore.text, at: Date.now(), corrected: true,
});
