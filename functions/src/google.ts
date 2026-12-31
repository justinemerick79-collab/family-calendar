import { isTimeZone, readRepeat, repeatProblem, writeRepeat } from './repeat.js';
import type { Birthday, CalEvent, EventDraft, Remind } from './types.js';

export interface GoogleTime {
  date?: string | null;
  dateTime?: string | null;
  timeZone?: string | null;
}
export interface GoogleEvent {
  id: string;
  /** 'cancelled' = deleted: Google still gives it when asked for its ID. */
  status?: string;
  recurringEventId?: string;
  summary?: string;
  location?: string;
  description?: string;
  colorId?: string;
  /** Hidden fields that Google keeps with the event. Ours: the IDs of people, the days of the reminder, the year of a birthday, and the mark of a chore time. Never a name. */
  extendedProperties?: { shared?: Record<string, string> };
  start: GoogleTime;
  end: GoogleTime;
  recurrence?: string[];
}

const REMINDS: Remind[] = [7, 14, 30, 'all'];
const isYear = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1900 && (value as number) <= 2200;
const readBirthday = (text: string | undefined): Birthday | undefined => (isYear(Number(text)) ? Number(text) : text ? 'yes' : undefined);

export function fromGoogle(event: GoogleEvent): CalEvent {
  const people = event.extendedProperties?.shared?.people?.split(',').filter(Boolean) ?? [];
  const remind = REMINDS.find((r) => String(r) === event.extendedProperties?.shared?.remind);
  const birthday = readBirthday(event.extendedProperties?.shared?.birthday);
  const start = event.start.date ?? event.start.dateTime ?? '';
  return {
    id: event.id,
    ...(event.recurringEventId && { seriesId: event.recurringEventId }),
    title: event.summary ?? '(No title)',
    allDay: Boolean(event.start.date),
    start,
    end: event.end.date ?? event.end.dateTime ?? start,
    ...(event.start.timeZone && { timeZone: event.start.timeZone }),
    location: event.location ?? '',
    notes: event.description ?? '',
    ...(event.colorId && { colorId: event.colorId }),
    ...(people.length > 0 && { people }),
    ...(remind && { remind }),
    ...(birthday && { birthday }),
    ...(event.extendedProperties?.shared?.list === 'chores' && { list: 'chores' as const }),
    repeat: readRepeat(event.recurrence, { allDay: Boolean(event.start.date), start, timeZone: event.start.timeZone ?? 'UTC' }),
  };
}

export function toGoogle(draft: EventDraft, isNew: boolean) {
  // A patch must clear the unused kind of time, or Google keeps both and refuses the event.
  const time = (value: string): GoogleTime =>
    draft.allDay
      ? { date: value, ...(!isNew && { dateTime: null, timeZone: null }) }
      : { dateTime: value, timeZone: draft.timeZone, ...(!isNew && { date: null }) };
  // Empty text, not a removed field, so that one date can be for the whole family in a series that is not.
  const shared = {
    ...(draft.people && !(isNew && draft.people.length === 0) && { people: draft.people.join(',') }),
    ...(draft.remind !== undefined && !(isNew && !draft.remind) && { remind: String(draft.remind ?? '') }),
    ...(draft.birthday && { birthday: String(draft.birthday) }),
    ...(draft.list && { list: draft.list }),
  };
  return {
    summary: draft.title,
    location: draft.location,
    description: draft.notes,
    start: time(draft.start),
    end: time(draft.end),
    ...(draft.colorId ? { colorId: draft.colorId } : !isNew && { colorId: null }),
    ...(Object.keys(shared).length > 0 && { extendedProperties: { shared } }),
    ...(draft.repeat === 'none' && !isNew && { recurrence: [] }),
    ...(draft.repeat && draft.repeat !== 'none' && { recurrence: writeRepeat(draft.repeat, draft) }),
  };
}

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;

/** Returns what is wrong with a draft from the browser, or null. */
export function draftProblem(draft: EventDraft | undefined): string | null {
  if (!draft || typeof draft !== 'object') return 'The event is missing.';
  if (!isText(draft.title, 300) || !draft.title.trim()) return 'Give the event a title.';
  if (!isText(draft.location, 1000) || !isText(draft.notes, 8000)) return 'The location or notes are too long.';
  if (typeof draft.allDay !== 'boolean' || !isText(draft.timeZone, 60) || !isTimeZone(draft.timeZone)) return 'The event time is not valid.';
  const shape = draft.allDay ? /^\d{4}-\d\d-\d\d$/ : /^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:\d\d)$/;
  for (const value of [draft.start, draft.end]) {
    if (!isText(value, 40) || !shape.test(value) || Number.isNaN(Date.parse(value))) return 'The event time is not valid.';
  }
  const length = Date.parse(draft.end) - Date.parse(draft.start);
  if (length < 0 || (draft.allDay && length === 0)) return 'The event must end after it starts.';
  if (draft.colorId !== null && !/^([1-9]|1[01])$/.test(String(draft.colorId))) return 'The category color is not valid.';
  if (draft.people !== undefined) {
    const { people } = draft;
    if (!Array.isArray(people) || !people.every((id) => typeof id === 'string' && /^[\w-]{1,40}$/.test(id))) return 'The people are not valid.';
    // Google cuts a longer text and gives no error.
    if (people.join(',').length > 1024) return 'Too many people on one event.';
  }
  if (draft.remind != null && !REMINDS.includes(draft.remind)) return 'The reminder is not valid.';
  if (draft.birthday !== undefined && draft.birthday !== 'yes' && !isYear(draft.birthday)) return 'This year of birth is not right.';
  if (draft.list !== undefined && (draft.list !== 'chores' || draft.allDay)) return 'This chore time is not valid.';
  return draft.repeat === undefined ? null : repeatProblem(draft.repeat, draft);
}
