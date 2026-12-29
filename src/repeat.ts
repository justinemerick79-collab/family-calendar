import type { Repeat, RepeatRule } from '../functions/src/types';
import { addDays, addMonths, dayOfMonth, format, toDate, type Day } from './dates';

export const weekday = (day: Day) => toDate(day).getDay();
const isLastDay = (day: Day) => dayOfMonth(addDays(day, 1)) === 1;
const isLastWeek = (day: Day) => dayOfMonth(addDays(day, 7)) <= 7;
const isEndOfFebruary = (day: Day) => day.slice(5, 7) === '02' && isLastDay(day);
const nth = (day: Day) => Math.ceil(dayOfMonth(day) / 7);
const NTH = ['', 'first', 'second', 'third', 'fourth'];

export const isRule = (repeat: Repeat): repeat is RepeatRule => typeof repeat === 'object';
/** The date of the first event decides these patterns, so a tapped date cannot move the series. */
export const isPattern = (repeat: Repeat) => repeat === 'custom' || (isRule(repeat) && ((repeat.days?.length ?? 1) > 1 || repeat.on !== undefined));

/** The first of the chosen days, from `day` on. */
function nextOn(days: number[], day: Day): Day {
  while (!days.includes(weekday(day))) day = addDays(day, 1);
  return day;
}

type Place = RepeatRule['on'];
/** The ways to say this date of a month. "Second Thursday" is not possible on day 29 or later. */
export function placesOf(day: Day): [Place, string][] {
  const name = format(day, { weekday: 'long' });
  return [
    [undefined, `day ${dayOfMonth(day)}`],
    ...(nth(day) < 5 ? [['weekday', `${NTH[nth(day)]} ${name}`] as [Place, string]] : []),
    ...(isLastWeek(day) ? [['last-weekday', `last ${name}`] as [Place, string]] : []),
    ...(isLastDay(day) ? [['last-day', 'last day'] as [Place, string]] : []),
  ];
}

/** A first date that is in the pattern. If this is not a chosen weekday, it is the next one of them. */
export function fitTo(repeat: Repeat, day: Day): { repeat: Repeat; day: Day } {
  if (!isRule(repeat)) return { repeat, day };
  if (repeat.days) return { repeat, day: nextOn(repeat.days, day) };
  if (!repeat.on || (repeat.unit === 'yearly' ? isEndOfFebruary(day) : placesOf(day).some(([place]) => place === repeat.on))) return { repeat, day };
  const { on, ...rest } = repeat;
  if (repeat.unit === 'yearly') return { repeat: rest, day };
  // "Fifth Friday" is not in each month, so it becomes the last one. From another date, "last" becomes a plain place.
  return { repeat: { ...rest, ...(on === 'weekday' ? { on: 'last-weekday' } : on === 'last-weekday' ? { on: 'weekday' } : {}) }, day };
}

/** A person chose another first date: one single weekday goes with it. */
export const follow = (repeat: Repeat, day: Day) =>
  isRule(repeat) && repeat.days?.length === 1 ? { repeat: { ...repeat, days: [weekday(day)] }, day } : fitTo(repeat, day);

const key = (repeat: Repeat) => (isRule(repeat) ? JSON.stringify([repeat.unit, repeat.every, repeat.days, repeat.on, repeat.until, repeat.count]) : repeat);
export const isSameRepeat = (a: Repeat, b: Repeat) => key(a) === key(b);

const NAMES = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' };
export const unitName = (unit: RepeatRule['unit'], n: number) => `${NAMES[unit]}${n === 1 ? '' : 's'}`;
/** 2026-12-20 is a Sunday. */
const dayName = (n: number) => format(addDays('2026-12-20', n), { weekday: 'long' });

/** "Every 2 weeks on Tuesday and Thursday, until June 10, 2027". `first` is the first date of the series. */
export function repeatText(rule: RepeatRule, first: Day): string {
  const { unit, every, days = [], on, until, count } = rule;
  const place = placesOf(first).find(([value]) => value === on)?.[1];
  const where = unit === 'weekly' ? ` on ${new Intl.ListFormat('en-US').format(days.map(dayName))}`
    : unit === 'monthly' ? ` on ${on ? 'the ' : ''}${place}`
    : unit === 'yearly' ? ` on ${on ? 'the last day of February' : format(first, { month: 'long', day: 'numeric' })}` : '';
  const end = until ? `, until ${format(until, { month: 'long', day: 'numeric', year: 'numeric' })}` : count ? `, ${count} time${count === 1 ? '' : 's'}` : '';
  return `Every ${every === 1 ? NAMES[unit] : `${every} ${unitName(unit, every)}`}${where}${end}`;
}

/** The dates of a series up to `to`, for the made-up calendar. The real ones come from Google. */
export function datesOf(repeat: Repeat, first: Day, to: Day): Day[] {
  if (repeat === 'none') return [first];
  // The made-up pattern that the app does not know.
  const rule: RepeatRule = isRule(repeat) ? repeat : { unit: 'weekly', every: 1, days: [weekday(first)] };
  const month = (day: Day) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  const place = placesOf(first).find(([value]) => value === rule.on)?.[1];
  const fits = (day: Day, n: number) => {
    if (rule.unit === 'daily') return n % rule.every === 0;
    if (rule.unit === 'weekly') return rule.days!.includes(weekday(day)) && Math.floor((n + weekday(first)) / 7) % rule.every === 0;
    if (rule.unit === 'yearly') return (rule.on ? isEndOfFebruary(day) : day.slice(5) === first.slice(5)) && (Number(day.slice(0, 4)) - Number(first.slice(0, 4))) % rule.every === 0;
    return (month(day) - month(first)) % rule.every === 0 && placesOf(day).some(([value, name]) => value === rule.on && (rule.on === 'last-day' || name === place));
  };
  const last = rule.until && rule.until < to ? rule.until : to;
  const dates: Day[] = [];
  for (let n = 0, day = first; day <= last && dates.length < (rule.count ?? Infinity); day = addDays(first, ++n)) if (fits(day, n)) dates.push(day);
  return dates;
}

/** Where "Ends: on a date" starts: about three months later. */
export const firstEnd = (first: Day) => addDays(addMonths(first, 3), dayOfMonth(first) > 28 ? 27 : dayOfMonth(first) - 1);
