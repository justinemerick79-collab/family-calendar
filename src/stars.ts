import { checksOf, choreWeek, isForChoreTime, isOff, isOnDay, recordId, turnFor, type Chore, type ChoreRecord, type HasSchool, type IsChoreDay } from './chores';
import type { Person } from './lists';
import { addDays, daysFrom, type Day } from './dates';
import { isFull } from './routines';

/** Only `paused` is used now: stars are paused for a child from one Monday on, until a newer one. Until 2026-12-31 this was the weekly reward
 * and its price in stars; "Spend stars" replaced it, and the old numbers stay in the data. */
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

/** The bonus numbers of one child. 0 or nothing = no bonus. */
export interface Bonuses { allDone?: number; weekBonus?: number }
/** Firestore `settings/stars`. */
export type SpendFrom = 'child' | 'household';
/** `start` = the first Monday that counts for the balance, or null until a device sets it. */
/** `saving` = the ID of the reward that each child saves for, and the household under `household`. Empty or nothing = none. */
export interface StarSettings { children: Record<string, Bonuses>; spendFrom: SpendFrom; start: Day | null; saving: Record<string, string> }
export const MAX_BONUS = 10;
const bonusNumber = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? Math.min(value, MAX_BONUS) : 0);
export function readStars(data: unknown): StarSettings {
  const children = (data as { children?: unknown } | undefined)?.children;
  const { spendFrom, start, saving } = (data ?? {}) as { spendFrom?: unknown; start?: unknown; saving?: unknown };
  const picks = saving && typeof saving === 'object' ? Object.entries(saving).filter((pick): pick is [string, string] => typeof pick[1] === 'string' && pick[1] !== '') : [];
  const more = { spendFrom: spendFrom === 'household' ? 'household' as const : 'child' as const, start: typeof start === 'string' ? start as Day : null, saving: Object.fromEntries(picks) };
  if (!children || typeof children !== 'object') return { children: {}, ...more };
  return {
    ...more,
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

/** Firestore `starBook`: the stars of one child in one finished week, or a reward that was paid with stars.
 * The app loads only two weeks of the log, and the balance needs all weeks. */
export type BookEntry =
  | { id: string; kind: 'week'; person: string; week: Day; stars: number }
  /** `parts` = what each child paid. They are saved, so the balance of each child is the same with both settings. */
  | { id: string; kind: 'spent'; stars: number; text: string; day: Day; from: string; parts: Record<string, number>; at: number; /** The prize from the list, if it was one. */ prize?: string };
export type Reward = Extract<BookEntry, { kind: 'spent' }>;
export const HOUSEHOLD = 'household';
const weekEntryId = (person: string, week: Day) => `week_${person}_${week}`;

/** What a child can spend: all finished weeks, less the rewards. The stars of this week are never in it. */
export function balanceOf(book: BookEntry[], child: string): number {
  const sum = book.reduce((total, e) => total + (e.kind === 'week' ? (e.person === child ? e.stars : 0) : -(e.parts[child] ?? 0)), 0);
  // Two rewards at the same moment can take more than there is.
  return Math.max(0, sum);
}
export const householdBalance = (book: BookEntry[], children: string[]) => children.reduce((sum, id) => sum + balanceOf(book, id), 0);

/** A family reward takes from each child in proportion to what they have (owner, 2026-12-31). Null if there are not enough stars. */
export function partsOf(stars: number, balances: Record<string, number>): Record<string, number> | null {
  const ids = Object.keys(balances).filter((id) => balances[id]! > 0).sort();
  const all = ids.reduce((sum, id) => sum + balances[id]!, 0);
  if (stars < 1 || stars > all) return null;
  const parts = Object.fromEntries(ids.map((id) => [id, Math.floor((stars * balances[id]!) / all)]));
  // The stars that the division leaves go to the largest rests first.
  let left = stars - ids.reduce((sum, id) => sum + parts[id]!, 0);
  const rest = (id: string) => (stars * balances[id]!) % all;
  for (const id of [...ids].sort((a, b) => rest(b) - rest(a))) {
    if (left === 0) break;
    parts[id]! += 1;
    left -= 1;
  }
  return Object.fromEntries(Object.entries(parts).filter(([, n]) => n > 0));
}

/** The finished weeks from the start that the book must have, for these children. */
export function weeksToClose(start: Day | null, today: Day): Day[] {
  const weeks: Day[] = [];
  for (let week = start; week && week < choreWeek(today); week = addDays(week, 7)) weeks.push(week);
  return weeks;
}
/** The totals to write for one finished week whose records are loaded: a missing one, and one that a correction changed. */
export function totalsFor(records: ChoreRecord[], book: BookEntry[], children: string[], week: Day): BookEntry[] {
  return children.flatMap((person) => {
    const stars = weekTotal(records, person, week);
    const has = book.find((e) => e.id === weekEntryId(person, week));
    return has?.kind === 'week' && has.stars === stars ? [] : [{ id: weekEntryId(person, week), kind: 'week' as const, person, week, stars }];
  });
}
export const isMissing = (book: BookEntry[], children: string[], week: Day) => children.some((person) => !book.some((e) => e.id === weekEntryId(person, week)));

/** Firestore `rewards`: something to save for, with its price in stars. The screens say "reward"; in the code a `Reward` is one that was paid.
 * A removed prize is only marked: nobody can save for it, and a device with an old copy cannot bring it back by a pick. */
export interface Prize { id: string; text: string; stars: number; createdAt: number; removed: boolean }
export const MAX_PRICE = 999;
export const prizesOf = (prizes: Prize[]) => prizes.filter((p) => !p.removed).sort((a, b) => a.stars - b.stars || a.createdAt - b.createdAt);

/** How far a child, or the household, is with the prize they save for. `saved` is the balance: only it can pay (owner, 2026-12-31).
 * `week` are the stars of this week, which count from Monday. */
export interface Saving { prize: Prize; saved: number; week: number; ready: boolean }
export function savingOf(settings: StarSettings | undefined, prizes: Prize[] | undefined, who: string, saved: number, week: number): Saving | null {
  const prize = prizes?.find((p) => p.id === settings?.saving[who] && !p.removed);
  return prize ? { prize, saved, week, ready: saved >= prize.stars } : null;
}
export const savingText = ({ prize, saved, ready }: Saving) => (ready ? `Ready: ${prize.text}` : `${saved} of ${prize.stars} saved · ${prize.text}`);
/** The two parts of the bar in percent: what is saved, and the stars of this week, which stop at the end of the bar. */
/** The short words on a medal. They are from a fixed list, so they wrap and are never cut. Only saved stars count for "to go". */
export const medalText = (saving: Saving | null, saved: number | null) =>
  saving ? (saving.ready ? 'Ready' : `${saving.prize.stars - saving.saved} to go`) : saved === null ? null : `${saved} saved`;

export function barOf({ prize, saved, week }: Saving): { solid: number; light: number } {
  const solid = Math.min(100, (saved / prize.stars) * 100);
  return { solid, light: Math.min(100 - solid, (week / prize.stars) * 100) };
}
