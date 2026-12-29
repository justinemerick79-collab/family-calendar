// Pure: a calendar file (iCal) from any service, as events for the app.
import { createHash } from 'node:crypto';
import ical, { type EventInstance, type VEvent } from 'node-ical';
import { isTimeZone } from './repeat.js';
import type { LinkedAnswer, LinkedEvent } from './types.js';

const DAY = 86_400_000;
const MOST = 500;

/** Some fields come with extra parts, such as a language. */
const textOf = (value: unknown, most: number) => String((value as { val?: unknown } | undefined)?.val ?? value ?? '').trim().slice(0, most);
/** The library puts a day at midnight of the computer that it runs on. */
const dayOf = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 24);

/** One date of a series keeps its ID when it moves: RECURRENCE-ID is the time that it had at first. Null = the file gives no ID. */
const idOf = ({ event, start, isRecurring }: EventInstance) => {
  const first = event.recurrenceid ?? (isRecurring ? start : null);
  return event.uid ? `${event.uid}${first ? ` ${first.toISOString()}` : ''}` : null;
};

function toEvent(found: EventInstance, byTime: boolean): LinkedEvent {
  const { event, start, end, isFullDay } = found;
  const title = textOf(found.summary, 300) || '(No title)';
  const from = isFullDay ? dayOf(start) : start.toISOString();
  const after = isFullDay ? dayOf(end > start ? end : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)) : (end > start ? end : start).toISOString();
  return { key: hash((!byTime && idOf(found)) || `${title} ${from}`), title, allDay: isFullDay, start: from, end: after, location: textOf(event.location, 300), notes: textOf(event.description, 1000) };
}

const isEvent = (part: unknown): part is VEvent => (part as VEvent | undefined)?.type === 'VEVENT' && Boolean((part as VEvent).start);

/** The library silently takes UTC for a zone name that it does not know. It reads the rules in the file only under the name from Outlook. */
function readEvents(file: string, timeZone: string): { events: VEvent[]; zones: string } {
  const zones = (text: string) => (text.match(/^BEGIN:VTIMEZONE[^]*?^END:VTIMEZONE/gm) ?? []).join('\r\n');
  const events = Object.values(ical.sync.parseICS(file)).filter(isEvent);
  const unknown = [...new Set(events.map((e) => e.start.tz).filter((tz) => tz && !isTimeZone(tz)))];
  if (!unknown.length) return { events, zones: zones(file) };
  const hasRules = new Set([...file.matchAll(/^TZID:(.+?)\r?$/gm)].map((found) => found[1]));
  const named = file.replace(/\bTZID([=:])"?([^":;\r\n]+)"?/g, (all, sign: string, name: string) =>
    (unknown.includes(name) ? `TZID${sign}${hasRules.has(name) ? `Customized Time Zone ${unknown.indexOf(name)}` : timeZone}` : all));
  return { events: Object.values(ical.sync.parseICS(named)).filter(isEvent), zones: zones(named) };
}

type Range = { from: Date; to: Date };
const expand = (event: VEvent, range: Range) => ical.expandRecurringEvent(event, { ...range, expandOngoing: true });
/** The dates that a file changed one by one. The library has each of them two times. */
const changedOf = (event: VEvent) => [...new Set(Object.values(event.recurrences ?? {}))] as VEvent[];
const isAt = (a: Date | undefined, b: Date) => a?.getTime() === b.getTime();

/** The library does not read RDATE, the extra dates of an event. A small file with the same time zones turns them into dates. */
function extraDates(event: VEvent, { from, to }: Range, zones: string): EventInstance[] {
  const lists = [(event as { rdate?: unknown }).rdate].flat().filter(Boolean) as (string | { params?: Record<string, string>; val: string })[];
  if (!lists.length) return [];
  const starts = lists.flatMap((list) => {
    const { params = {}, val } = typeof list === 'string' ? { val: list } : list;
    const zone = params['VALUE'] === 'DATE' ? ';VALUE=DATE' : params['TZID'] ? `;TZID=${params['TZID']}` : '';
    // A period is "start/end".
    return val.split(',').map((date) => `DTSTART${zone}:${date.split('/')[0]}`);
  });
  const file = ['BEGIN:VCALENDAR', zones, ...starts.flatMap((start, i) => ['BEGIN:VEVENT', `UID:${i}`, start, 'END:VEVENT']), 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  const isFullDay = event.datetype === 'date';
  const length = (event.end ?? event.start).getTime() - event.start.getTime();
  const left = [event.start, ...Object.values(event.exdate ?? {}), ...changedOf(event).map((e) => e.recurrenceid)];
  return Object.values(ical.sync.parseICS(file)).filter(isEvent).map(({ start }) => {
    const end = isFullDay ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + Math.max(1, Math.round(length / DAY))) : new Date(start.getTime() + length);
    return { event, start, end, summary: event.summary, isFullDay, isRecurring: true, isOverride: false };
  }).filter(({ start, end }) => end >= from && start <= to && !left.some((date) => isAt(date, start)));
}

function datesOf(event: VEvent, range: Range, zones: string): EventInstance[] {
  const changed = changedOf(event);
  // Without a repeat rule, the library gives only the event itself.
  const found = event.rrule ? expand(event, range)
    : [...expand(event, range).filter(({ start }) => !changed.some((e) => isAt(e.recurrenceid, start))), ...changed.flatMap((e) => expand(e, range))];
  return [
    // A changed date can have a time in a series of whole days, or the other way around. The library goes by the series.
    ...found.flatMap((one) => (one.isOverride && (one.event.datetype === 'date') !== one.isFullDay ? expand(one.event, range).map((right) => ({ ...right, summary: one.summary })) : [one])),
    ...extraDates(event, range, zones),
  ];
}

/** `byTime` = the file has new IDs at each reading, so an event is known by its title and time. */
export function readLinkedCalendar(file: string, { timeZone, now, byTime }: { timeZone: string; now: number; byTime: boolean }): Omit<LinkedAnswer, 'byTime'> {
  // A time with no zone means "on the clock of the family", not of Google's computer. Only in events: a time zone has such times too.
  const zoned = file.replace(/\r?\n[ \t]/g, '').replace(/^BEGIN:VEVENT[^]*?^END:VEVENT/gm, (event) => event.replace(/^(DTSTART|DTEND|EXDATE|RDATE|RECURRENCE-ID)(?:;VALUE=DATE-TIME)?:(\d{8}T\d{6}(?:,\d{8}T\d{6})*)\r?$/gm, `$1;TZID=${timeZone}:$2`));
  const range = { from: new Date(now - 40 * DAY), to: new Date(now + 400 * DAY) };
  const { events: parts, zones } = readEvents(zoned, timeZone);
  const events = parts
    .flatMap((event) => {
      try {
        return datesOf(event, range, zones).filter((found) => found.event.status !== 'CANCELLED').map((found) => toEvent(found, byTime));
      } catch {
        // One event that nobody can read must not hide the others.
        return [];
      }
    })
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const each = [...new Map(events.map((e) => [e.key, e])).values()];
  return { events: each.slice(0, MOST), isCut: each.length > MOST };
}

/** True if the two readings of one file, some moments apart, have the same IDs. */
export const hasFixedIds = (a: LinkedEvent[], b: LinkedEvent[]) => {
  const known = new Set(a.map((e) => e.key));
  return b.every((e) => known.has(e.key));
};
