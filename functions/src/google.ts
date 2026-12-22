import type { CalEvent, EventDraft, Repeat } from './types.js';

export interface GoogleTime {
  date?: string | null;
  dateTime?: string | null;
  timeZone?: string | null;
}
export interface GoogleEvent {
  id: string;
  recurringEventId?: string;
  summary?: string;
  location?: string;
  description?: string;
  colorId?: string;
  /** Hidden fields that Google keeps with the event. Ours holds only IDs, never a name. */
  extendedProperties?: { shared?: Record<string, string> };
  start: GoogleTime;
  end: GoogleTime;
  recurrence?: string[];
}

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Only rules the app can rebuild exactly are "simple"; anything else is left to Google Calendar. */
export function readRepeat(recurrence: string[] | undefined, startDate: string): Repeat {
  if (!recurrence?.length) return 'none';
  if (recurrence.length > 1 || !recurrence[0]!.startsWith('RRULE:')) return 'custom';
  const rule = new Map(
    recurrence[0]!.slice(6).split(';').map((part) => part.split('=') as [string, string]),
  );
  const freq = rule.get('FREQ')?.toLowerCase();
  if (freq === 'weekly' && rule.get('BYDAY') === DAYS[new Date(`${startDate}T00:00:00Z`).getUTCDay()]) {
    rule.delete('BYDAY');
  }
  if (rule.get('INTERVAL') === '1') rule.delete('INTERVAL');
  rule.delete('WKST');
  rule.delete('FREQ');
  if (rule.size > 0) return 'custom';
  return freq === 'daily' || freq === 'weekly' || freq === 'monthly' || freq === 'yearly' ? freq : 'custom';
}

export function fromGoogle(event: GoogleEvent): CalEvent {
  const people = event.extendedProperties?.shared?.people?.split(',').filter(Boolean) ?? [];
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
    repeat: readRepeat(event.recurrence, start.slice(0, 10)),
  };
}

export function toGoogle(draft: EventDraft, isNew: boolean) {
  // A patch must clear the unused kind of time, or Google keeps both and refuses the event.
  const time = (value: string): GoogleTime =>
    draft.allDay
      ? { date: value, ...(!isNew && { dateTime: null, timeZone: null }) }
      : { dateTime: value, timeZone: draft.timeZone, ...(!isNew && { date: null }) };
  return {
    summary: draft.title,
    location: draft.location,
    description: draft.notes,
    start: time(draft.start),
    end: time(draft.end),
    ...(draft.colorId ? { colorId: draft.colorId } : !isNew && { colorId: null }),
    // Empty text, not a removed field, so that one date can be for the whole family in a series that is not.
    ...(draft.people && !(isNew && draft.people.length === 0) && { extendedProperties: { shared: { people: draft.people.join(',') } } }),
    ...(draft.repeat === 'none' && !isNew && { recurrence: [] }),
    ...(draft.repeat && draft.repeat !== 'none' && { recurrence: [`RRULE:FREQ=${draft.repeat.toUpperCase()}`] }),
  };
}

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;

/** Returns what is wrong with a draft from the browser, or null. */
export function draftProblem(draft: EventDraft | undefined): string | null {
  if (!draft || typeof draft !== 'object') return 'The event is missing.';
  if (!isText(draft.title, 300) || !draft.title.trim()) return 'Give the event a title.';
  if (!isText(draft.location, 1000) || !isText(draft.notes, 8000)) return 'The location or notes are too long.';
  if (typeof draft.allDay !== 'boolean' || !isText(draft.timeZone, 60)) return 'The event time is not valid.';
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
  if (draft.repeat !== undefined && !['none', 'daily', 'weekly', 'monthly', 'yearly'].includes(draft.repeat)) {
    return 'The repeat setting is not valid.';
  }
  return null;
}
