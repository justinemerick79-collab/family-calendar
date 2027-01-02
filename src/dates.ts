import type { CalEvent, EventDraft, Remind, Repeat } from '../functions/src/types';
import { fitTo, follow, isRule } from './repeat';

/** Days are 'YYYY-MM-DD' strings in this device's time zone. */
export type Day = string;

export const pad = (n: number) => String(n).padStart(2, '0');

export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function toDate(day: Day, time = '00:00'): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const [h, min] = time.split(':').map(Number) as [number, number];
  return new Date(y, m - 1, d, h, min);
}

export function addDays(day: Day, n: number): Day {
  const d = toDate(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

/** First day of the month `n` months away. */
export function addMonths(day: Day, n: number): Day {
  const d = toDate(day);
  return toDay(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

/** Whole days between two days; rounding absorbs the hour gained or lost at a clock change. */
export const daysBetween = (a: Day, b: Day) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);

/** Weeks start on Sunday. */
export const startOfWeek = (day: Day): Day => addDays(day, -toDate(day).getDay());

export const daysFrom = (first: Day, count: number): Day[] => Array.from({ length: count }, (_, i) => addDays(first, i));

/** The whole weeks that cover a month. */
export function monthDays(day: Day): Day[] {
  const first = startOfWeek(addMonths(day, 0));
  const last = addDays(addMonths(day, 1), -1);
  return daysFrom(first, Math.ceil((daysBetween(first, last) + 1) / 7) * 7);
}

export const format = (day: Day, options: Intl.DateTimeFormatOptions) => toDate(day).toLocaleDateString('en-US', options);
/** "Thu, Jan 14". */
export const shortDay = (day: Day) => format(day, { weekday: 'short', month: 'short', day: 'numeric' });
/** The time zone of this device, which a new event gets. */
export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** "Wednesday, January 13" */
export const longDay = (day: Day) => format(day, { weekday: 'long', month: 'long', day: 'numeric' });
/** 13 for January 13. */
export const dayOfMonth = (day: Day) => Number(day.slice(8));

export const eventCount = (n: number) => `${n} event${n === 1 ? '' : 's'}`;

export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return `${h % 12 || 12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

/** First and last day an event covers. One that ends at midnight does not count on the next day. */
export function eventDays(event: Pick<CalEvent, 'allDay' | 'start' | 'end'>): { first: Day; last: Day } {
  if (event.allDay) return { first: event.start, last: addDays(event.end, -1) };
  const start = new Date(event.start);
  const end = new Date(event.end);
  return { first: toDay(start), last: toDay(end > start ? new Date(end.getTime() - 1) : end) };
}

/** Events on a day: all-day first, then by start time. */
export function eventsOn(events: CalEvent[], day: Day): CalEvent[] {
  return events
    .filter((e) => {
      const { first, last } = eventDays(e);
      return first <= day && day <= last;
    })
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || Date.parse(a.start) - Date.parse(b.start) || a.title.localeCompare(b.title));
}

export const isPast = (event: CalEvent, now: Date) => (event.allDay ? eventDays(event).last < toDay(now) : new Date(event.end) <= now);
/** For a day that can be too full: what is over is the first to go behind "+3 more". */
export const pastLast = (list: CalEvent[], now: Date) => [...list.filter((e) => !isPast(e, now)), ...list.filter((e) => isPast(e, now))];

/** "4:30p": for a narrow day of the month. */
export const shortTime = (time: string) => formatTime(time).replace(/ ([AP])M/, (_, half: string) => half.toLowerCase());

/** "9:30 – 10:15 AM", or "11 AM – 1 PM" across noon. */
export function timeRange(event: CalEvent): string {
  if (event.allDay) return 'All day';
  const [start, end] = [event.start, event.end].map((t) => formatTime(toTime(new Date(t)))) as [string, string];
  if (start === end) return start;
  // From 12 hours on, "9 – 10 AM" would look like one hour.
  const short = Date.parse(event.end) - Date.parse(event.start) < 12 * 3_600_000;
  return `${short && start.slice(-2) === end.slice(-2) ? start.slice(0, -3) : start} – ${end}`;
}

/** What the event form edits. End dates here are inclusive, as people say them. */
export interface EventForm {
  title: string;
  allDay: boolean;
  startDay: Day;
  startTime: string;
  endDay: Day;
  endTime: string;
  location: string;
  notes: string;
  colorId: string | null;
  /** Empty = the whole family. */
  people: string[];
  /** "Count the days". null = no. */
  remind: Remind | null;
  repeat: Repeat;
}

/** `at` = a person tapped an hour, maybe in the column of one person. */
export function newForm(day: Day, now: Date, at?: { time: string; people: string[] }): EventForm {
  // Next full hour, but never past 10 PM so the default end stays on the same day.
  const hour = Math.min(now.getHours() + 1, 22);
  const form: EventForm = {
    title: '', allDay: false, startDay: day, startTime: `${pad(hour)}:00`, endDay: day, endTime: `${pad(hour + 1)}:00`,
    location: '', notes: '', colorId: null, people: [], remind: null, repeat: 'none',
  };
  return at ? { ...moveStart(form, day, at.time), people: at.people } : form;
}

export function formFromEvent(event: CalEvent): EventForm {
  const common = {
    title: event.title, location: event.location, notes: event.notes,
    colorId: event.colorId ?? null, people: event.people ?? [], remind: event.remind ?? null, repeat: event.repeat, allDay: event.allDay,
  };
  if (event.allDay) {
    return { ...common, startDay: event.start, endDay: addDays(event.end, -1), startTime: '09:00', endTime: '10:00' };
  }
  const start = new Date(event.start);
  const end = new Date(event.end);
  return { ...common, startDay: toDay(start), startTime: toTime(start), endDay: toDay(end), endTime: toTime(end) };
}

/** Changing the start keeps the event's length. On another day, the repeat pattern goes with it. */
export function moveStart(form: EventForm, day: Day, startTime: string): EventForm {
  const { repeat, day: startDay } = day === form.startDay ? { repeat: form.repeat, day } : follow(form.repeat, day);
  const length = toDate(form.endDay, form.endTime).getTime() - toDate(form.startDay, form.startTime).getTime();
  const end = new Date(toDate(startDay, startTime).getTime() + length);
  return form.allDay
    ? { ...form, repeat, startDay, startTime, endDay: addDays(startDay, daysBetween(form.startDay, form.endDay)) }
    : { ...form, repeat, startDay, startTime, endDay: toDay(end), endTime: toTime(end) };
}

export function formProblem(form: EventForm): string | null {
  if (!form.title.trim()) return 'Give the event a title.';
  const backwards = form.allDay
    ? form.endDay < form.startDay
    : toDate(form.endDay, form.endTime) <= toDate(form.startDay, form.startTime);
  if (backwards) return 'The event must end after it starts.';
  return isRule(form.repeat) && form.repeat.until && form.repeat.until < form.startDay ? 'The repeats must end after the first date.' : null;
}

export function toDraft(form: EventForm, timeZone: string): EventDraft {
  return {
    title: form.title.trim(), location: form.location.trim(), notes: form.notes.trim(),
    colorId: form.colorId, people: form.people, allDay: form.allDay, timeZone,
    start: form.allDay ? form.startDay : toDate(form.startDay, form.startTime).toISOString(),
    end: form.allDay ? addDays(form.endDay, 1) : toDate(form.endDay, form.endTime).toISOString(),
    ...(form.remind && { remind: form.remind }),
    ...(form.repeat !== 'custom' && { repeat: form.repeat }),
  };
}

/**
 * The form shows the occurrence that was tapped, but a series is stored at its first date.
 * Move the first date by as many days as the person moved the tapped one.
 */
export function toSeriesForm(form: EventForm, tapped: CalEvent, series: CalEvent): EventForm {
  const moved = daysBetween(formFromEvent(tapped).startDay, form.startDay);
  const { repeat, day: startDay } = fitTo(form.repeat, addDays(formFromEvent(series).startDay, moved));
  return { ...form, repeat, startDay, endDay: addDays(startDay, daysBetween(form.startDay, form.endDay)) };
}

/** "Jan 10 – 16", or "Jan 31 – Feb 6". */
export function weekRange(days: Day[]) {
  const [a, b] = [days[0]!, days.at(-1)!];
  const end = a.slice(0, 7) === b.slice(0, 7) ? format(b, { day: 'numeric' }) : format(b, { month: 'short', day: 'numeric' });
  return `${format(a, { month: 'short', day: 'numeric' })} – ${end}`;
}
