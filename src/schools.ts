import type { SchoolDate } from '../functions/src/types';
import { addDays, dayOfMonth, formatTime, toDate, toDay, type Day } from './dates';
import type { Person } from './lists';

export type SchoolKind = 'off' | 'early' | 'normal';
/** A day or a range that a parent typed. `time` is when an early day ends. */
export interface OwnDay { from: Day; to: Day; name: string; kind: 'off' | 'early'; time: string | null }
interface WeeklyEarly { weekday: number; time: string; from: Day; to: Day }
export interface School {
  id: string;
  name: string;
  people: string[];
  /** A public calendar link, or empty. */
  link: string;
  /** What a parent said about a title that is not clear. The key is the title without its year. */
  answers: Record<string, SchoolKind>;
  weekly: WeeklyEarly | null;
  /** Each has its own ID, so that two parents can add days at the same time. */
  days: Record<string, OwnDay>;
  /** The calendar of a school does not say when summer is. Missing in schools from before 2026-12-28. */
  summer?: { from: Day; to: Day } | null;
  createdAt: number;
}

/** "Juneteenth, 2027" and "Juneteenth 2028" are the same, so an answer is good for each year. */
export const titleKey = (title: string) => title.toLowerCase().replace(/\b20\d\d\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** What the words say, or null if a parent must say it. Only the title counts: the text of a normal day can have "early release" in it. */
export function clearKind(title: string): 'off' | 'early' | null {
  if (/\bno school\b|\bschools? closed\b/i.test(title)) return 'off';
  return /\bearly[ -](dismissal|release)\b|\bnoon dismissal\b|\bhalf[ -]day\b/i.test(title) ? 'early' : null;
}
const kindOf = (school: School, title: string): SchoolKind | null => clearKind(title) ?? school.answers[titleKey(title)] ?? null;

/** The titles that are not clear, each one time. */
export function questions(dates: SchoolDate[]): string[] {
  const titles = new Map<string, string>();
  for (const { title } of dates) if (!clearKind(title) && titleKey(title) && !titles.has(titleKey(title))) titles.set(titleKey(title), title);
  return [...titles.values()];
}
export const unanswered = (school: Pick<School, 'answers'>, dates: SchoolDate[]) => questions(dates).filter((title) => !school.answers[titleKey(title)]);

interface Status { kind: 'off' | 'early'; reason: string; time: string | null; weekly: boolean }

/** "No School Winter Break" -> "Winter Break". */
const reasonOf = (title: string) => title.replace(/\(?\bno school\b\)?/i, '').replace(/^[\s:,–-]+|[\s:,–-]+$/g, '');

const covers = (range: { from: Day; to: Day }, day: Day) => range.from <= day && day <= range.to;
const isWeekend = (day: Day) => [0, 6].includes(toDate(day).getDay());
const inSummer = ({ summer }: School, day: Day) => Boolean(summer && covers(summer, day));

/** A day by hand is stronger than the link, and the link is stronger than the weekly early day. */
export function statusOn(school: School, dates: SchoolDate[], day: Day): Status | null {
  if (isWeekend(day) || inSummer(school, day)) return null;
  const own = Object.values(school.days).filter((d) => covers(d, day)).sort((a, b) => Number(b.kind === 'off') - Number(a.kind === 'off'))[0];
  if (own) return { kind: own.kind, reason: own.name, time: own.time, weekly: false };
  const listed = dates.filter((d) => covers(d, day));
  for (const kind of ['off', 'early'] as const) {
    const found = listed.find((d) => kindOf(school, d.title) === kind);
    if (found) return { kind, reason: reasonOf(found.title), time: null, weekly: false };
  }
  const { weekly } = school;
  return weekly?.weekday === toDate(day).getDay() && covers(weekly, day) ? { kind: 'early', reason: '', time: weekly.time, weekly: true } : null;
}

/** An early day is a school day, and so is a title that waits for an answer: a task too many is better than one that is missing.
 * A person with no school has Monday to Friday. */
export function hasSchool(schools: School[], datesOf: (school: School) => SchoolDate[], person: string, day: Day): boolean {
  if (isWeekend(day)) return false;
  const theirs = schools.filter((s) => s.people.includes(person));
  return !theirs.length || theirs.some((s) => !inSummer(s, day) && statusOn(s, datesOf(s), day)?.kind !== 'off');
}

/** `text` is for a line in the calendar, `month` is without the early day of each week, and `full` has the reasons. */
export interface SchoolLabel { text: string; month: string; full: string }

export function labelOn(schools: School[], datesOf: (school: School) => SchoolDate[], people: Person[], day: Day): SchoolLabel | null {
  const pupils = people.filter((p) => !p.removed && schools.some((s) => s.people.includes(p.id)));
  const all = pupils.flatMap((person) => {
    const status = schools.filter((s) => s.people.includes(person.id)).map((s) => statusOn(s, datesOf(s), day)).find(Boolean);
    return status ? [{ person, status }] : [];
  });
  if (!all.length) return null;
  const say = (list: typeof all, reasons: boolean) => {
    if (!reasons && list.length === pupils.length && list.every(({ status }) => status.kind === 'off')) return 'No school';
    const names = new Map<string, string[]>();
    for (const { person, status } of list) {
      const what = status.kind === 'off' ? 'no school' : status.time ? `out at ${formatTime(status.time)}` : 'out early';
      const text = reasons && status.reason ? `${what} (${status.reason})` : what;
      names.set(text, [...(names.get(text) ?? []), person.name]);
    }
    return [...names].map(([text, who]) => `${who.join(', ')}: ${text}`).join(' · ');
  };
  return { text: say(all, false), month: say(all.filter(({ status }) => !status.weekly), false), full: say(all, true) };
}

/** "3/29-4/2/2027 Easter Break", as a school prints it. Lines that are not clear come back, so that a parent can correct them. */
export function readLines(text: string, kind: OwnDay['kind'], time: string | null): { days: OwnDay[]; rest: string } {
  const days: OwnDay[] = [];
  const toReal = (year: number, month: number, date: number): Day | null => {
    const day = toDay(new Date(year, month - 1, date));
    return Number(day.slice(5, 7)) === month && dayOfMonth(day) === date ? day : null;
  };
  const rest = text.split('\n').filter((line) => {
    if (!line.trim()) return false;
    const parts = /^\s*(\d\d?)\/(\d\d?)(?:\/(\d{4}))?(?:\s*(-|–|&|to)\s*(\d\d?)\/(\d\d?)\/(\d{4}))?\s+(\S.*)$/.exec(line);
    if (!parts) return true;
    const [, m1, d1, y1, sign, m2, d2, y2, name] = parts;
    if (!y1 && !y2) return true;
    const to = sign ? toReal(Number(y2), Number(m2), Number(d2)) : null;
    // "12/21-1/1/2027" starts in the year before.
    const from = toReal(Number(y1 ?? (Number(m1) > Number(m2) ? Number(y2) - 1 : y2)), Number(m1), Number(d1));
    if (!from || (sign && (!to || to < from || to > addDays(from, 100)))) return true;
    if (sign === '&' && to !== addDays(from, 1)) return true;
    days.push({ from, to: to ?? from, name: name!.replace(/\s*\*+\s*$/, '').trim().slice(0, 60), kind, time: kind === 'early' ? time : null });
    return false;
  }).join('\n');
  return { days, rest };
}

export const inOrderOfDay = (days: School['days']) => Object.entries(days).sort(([, a], [, b]) => a.from.localeCompare(b.from) || a.name.localeCompare(b.name));

export type SchoolFields = Omit<School, 'id' | 'createdAt'>;
/** Only what this parent changed, as "answers.juneteenth": each answer and each day by itself. `undefined` removes one. */
export function changesOf(before: SchoolFields, now: SchoolFields): Record<string, unknown> {
  const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  const changes: Record<string, unknown> = {};
  for (const key of ['name', 'people', 'link', 'weekly', 'summer'] as const) if (differs(before[key], now[key])) changes[key] = now[key];
  for (const part of ['answers', 'days'] as const) {
    for (const key of Object.keys({ ...before[part], ...now[part] })) if (differs(before[part][key], now[part][key])) changes[`${part}.${key}`] = now[part][key];
  }
  return changes;
}
