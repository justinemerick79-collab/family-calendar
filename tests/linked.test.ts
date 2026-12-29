import { expect, test } from 'vitest';
import { goingOf, isOut, linesOf, toCalEvents, type LinkedCalendar, type NotGoing } from '../src/linked';
import type { Person } from '../src/lists';
import { hasFixedIds, readLinkedCalendar } from '../functions/src/linkedCalendar';

const event = (...lines: string[]) => ['BEGIN:VEVENT', 'DTSTAMP:20261201T000000Z', ...lines, 'END:VEVENT'].join('\r\n');
const file = (...events: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//test//EN', ...events, 'END:VCALENDAR'].join('\r\n');
const options = { timeZone: 'America/Los_Angeles', now: Date.parse('2026-12-28T12:00:00-08:00'), byTime: false };
const read = (...events: string[]) => readLinkedCalendar(file(...events), options).events;
const at = (iso: string) => new Date(iso).toISOString();

test('a time in UTC, with a zone and with none', () => {
  const found = read(
    event('UID:a', 'SUMMARY:Game\\, home', 'DTSTART:20270106T041500Z', 'DTEND:20270106T053000Z', 'LOCATION:Ice Rink\\, 4500 N Grand Ave E'),
    event('UID:b', 'SUMMARY:Zone', 'DTSTART;TZID=America/New_York:20270107T200000', 'DTEND;TZID=America/New_York:20270107T210000'),
    event('UID:c', 'SUMMARY:No zone', 'DTSTART:20270108T200000', 'DURATION:PT1H15M'),
  );
  expect(found.map(({ title, start, end, location }) => ({ title, start, end, location }))).toEqual([
    { title: 'Game, home', start: at('2027-01-05T20:15:00-08:00'), end: at('2027-01-05T21:30:00-08:00'), location: 'Ice Rink, 4500 N Grand Ave E' },
    { title: 'Zone', start: at('2027-01-07T17:00:00-08:00'), end: at('2027-01-07T18:00:00-08:00'), location: '' },
    { title: 'No zone', start: at('2027-01-08T20:00:00-08:00'), end: at('2027-01-08T21:15:00-08:00'), location: '' },
  ]);
});

test('a file with its own time zone, and an event that nobody can read', () => {
  const zone = ['BEGIN:VTIMEZONE', 'TZID:Rink time', 'BEGIN:STANDARD', 'DTSTART:20201101T020000', 'TZOFFSETFROM:-0400', 'TZOFFSETTO:-0500', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD',
    'BEGIN:DAYLIGHT', 'DTSTART:20200308T020000', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0400', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT', 'END:VTIMEZONE'].join('\r\n');
  const found = read(zone, event('UID:bad', 'SUMMARY:Bad', 'DTSTART:not a date'), event('UID:a', 'SUMMARY:Game', 'DTSTART;TZID=Rink time:20270107T200000'), event('UID:b', 'SUMMARY:Summer', 'DTSTART;TZID=Rink time:20270707T200000'),
    event('UID:c', 'SUMMARY:Name with no rules', 'DTSTART;TZID=Somewhere:20270708T200000'));
  expect(found.map((e) => e.start)).toEqual(['2027-01-07T20:00:00-05:00', '2027-07-07T20:00:00-04:00', '2027-07-08T20:00:00-07:00'].map(at));
});

test('whole days end on the day after, as Google stores them', () => {
  const found = read(event('UID:a', 'SUMMARY:Tournament', 'DTSTART;VALUE=DATE:20270115', 'DTEND;VALUE=DATE:20270118'), event('UID:b', 'SUMMARY:One day', 'DTSTART;VALUE=DATE:20270120'));
  expect(found.map(({ allDay, start, end }) => [allDay, start, end])).toEqual([[true, '2027-01-15', '2027-01-18'], [true, '2027-01-20', '2027-01-21']]);
});

const practice = ['UID:p', 'SUMMARY:Practice', 'DTSTART;TZID=America/Los_Angeles:20270301T180000', 'DTEND;TZID=America/Los_Angeles:20270301T190000', 'RRULE:FREQ=WEEKLY;COUNT=5', 'EXDATE;TZID=America/Los_Angeles:20270308T180000'];
const moved = ['UID:p', 'SUMMARY:Practice', 'RECURRENCE-ID;TZID=America/Los_Angeles:20270322T180000', 'DTSTART;TZID=America/Los_Angeles:20270323T170000', 'DTEND;TZID=America/Los_Angeles:20270323T180000'];

test('a series has its left-out and moved dates, and keeps its time after the clock change', () => {
  const found = read(event(...practice), event(...moved));
  // The clock changes on March 14.
  expect(found.map((e) => e.start)).toEqual(['2027-03-01T18:00:00-08:00', '2027-03-15T18:00:00-07:00', '2027-03-23T17:00:00-07:00', '2027-03-29T18:00:00-07:00'].map(at));
  expect(new Set(found.map((e) => e.key)).size).toBe(4);
  // The moved date is the same event as before it moved.
  const before = read(event(...practice)).find((e) => e.start === at('2027-03-22T18:00:00-07:00'))!;
  expect(found[2]!.key).toBe(before.key);
});

test('a moved game keeps its key, and a cancelled one goes away', () => {
  const game = (time: string, ...more: string[]) => event('UID:g', 'SUMMARY:Game', `DTSTART:${time}`, ...more);
  const [before, after] = [read(game('20270106T040000Z')), read(game('20270107T050000Z'))];
  expect(after[0]!.key).toBe(before[0]!.key);
  expect(after[0]!.start).not.toBe(before[0]!.start);
  expect(read(game('20270106T040000Z', 'STATUS:CANCELLED'))).toEqual([]);
  expect(read(event(...practice), event(...moved, 'STATUS:CANCELLED'))).toHaveLength(3);
});

test('events with no ID are known by title and time', () => {
  const found = read(event('SUMMARY:Game', 'DTSTART:20270106T040000Z'), event('SUMMARY:Game', 'DTSTART:20270113T040000Z'));
  expect(new Set(found.map((e) => e.key)).size).toBe(2);
});

test('extra dates of an event, without the ones that are left out or changed', () => {
  const zone = ';TZID=America/Los_Angeles:';
  const base = ['UID:x', 'SUMMARY:Clinic', `DTSTART${zone}20270301T180000`, `DTEND${zone}20270301T190000`];
  const extra = [`RDATE${zone}20270305T180000,20270316T180000`, `RDATE${zone}20270318T180000`, `EXDATE${zone}20270305T180000`];
  const change = event('UID:x', 'SUMMARY:Clinic', `RECURRENCE-ID${zone}20270318T180000`, `DTSTART${zone}20270318T200000`, `DTEND${zone}20270318T210000`);
  const want = ['2027-03-01T18:00:00-08:00', '2027-03-16T18:00:00-07:00', '2027-03-18T20:00:00-07:00'].map(at);
  const found = read(event(...base, ...extra), change);
  expect(found.map((e) => e.start)).toEqual(want);
  expect(found[1]!.end).toBe(at('2027-03-16T19:00:00-07:00'));
  expect(new Set(found.map((e) => e.key)).size).toBe(3);
  expect(read(event(...base, ...extra, 'RRULE:FREQ=WEEKLY;COUNT=2'), change).map((e) => e.start)).toEqual([want[0], at('2027-03-08T18:00:00-08:00'), ...want.slice(1)]);
  // With no time zone, and whole days.
  expect(read(event('UID:y', 'DTSTART:20270106T200000', 'RDATE:20270107T200000')).map((e) => e.start)).toEqual(['2027-01-06T20:00:00-08:00', '2027-01-07T20:00:00-08:00'].map(at));
  expect(read(event('UID:z', 'DTSTART;VALUE=DATE:20270106', 'RDATE;VALUE=DATE:20270108')).map((e) => [e.start, e.end])).toEqual([['2027-01-06', '2027-01-07'], ['2027-01-08', '2027-01-09']]);
});

test('single dates of a series that is not in the file', () => {
  const one = (day: string) => event('UID:q', `SUMMARY:On ${day}`, `RECURRENCE-ID:202701${day}T040000Z`, `DTSTART:202701${day}T050000Z`);
  const found = read(one('06'), one('13'), one('20'));
  expect(found.map((e) => e.title)).toEqual(['On 06', 'On 13', 'On 20']);
  expect(new Set(found.map((e) => e.key)).size).toBe(3);
});

test('one date of a series can change between a whole day and a time', () => {
  const days = ['UID:d', 'SUMMARY:Camp', 'DTSTART;VALUE=DATE:20270106', 'RRULE:FREQ=DAILY;COUNT=2'];
  const timed = event('UID:d', 'SUMMARY:Camp', 'RECURRENCE-ID;VALUE=DATE:20270107', 'DTSTART:20270107T180000Z', 'DTEND:20270107T190000Z');
  const found = read(event(...days), timed);
  expect(found.map((e) => [e.allDay, e.start])).toEqual([[true, '2027-01-06'], [false, '2027-01-07T18:00:00.000Z']]);
  expect(found[1]!.key).toBe(read(event(...days))[1]!.key);
  const whole = read(event('UID:t', 'DTSTART:20270106T180000Z', 'RRULE:FREQ=DAILY;COUNT=2'), event('UID:t', 'RECURRENCE-ID:20270107T180000Z', 'DTSTART;VALUE=DATE:20270107'));
  expect(whole.map((e) => [e.allDay, e.start, e.end])).toEqual([[false, '2027-01-06T18:00:00.000Z', '2027-01-06T18:00:00.000Z'], [true, '2027-01-07', '2027-01-08']]);
});

test('a calendar with new IDs at each reading is known by title and time', () => {
  const one = (id: string) => file(event(`UID:${id}`, 'SUMMARY:Game', 'DTSTART:20270106T040000Z'));
  const keys = (id: string, byTime: boolean) => readLinkedCalendar(one(id), { ...options, byTime }).events;
  expect(hasFixedIds(keys('1', false), keys('1', false))).toBe(true);
  expect(hasFixedIds(keys('1', false), keys('2', false))).toBe(false);
  expect(hasFixedIds(keys('1', true), keys('2', true))).toBe(true);
});

test('old and far events are left out, and a long list is cut', () => {
  expect(read(event('UID:a', 'SUMMARY:Old', 'DTSTART:20260901T040000Z'), event('UID:b', 'SUMMARY:Far', 'DTSTART:20290901T040000Z'))).toEqual([]);
  const long = readLinkedCalendar(file(event('UID:d', 'SUMMARY:Daily', 'DTSTART:20261228T160000Z', 'RRULE:FREQ=HOURLY')), options);
  expect([long.events.length, long.isCut]).toEqual([500, true]);
  expect(readLinkedCalendar(file(), options)).toEqual({ events: [], isCut: false });
});

const person = (id: string, removed = false): Person => ({ id, name: id, kind: 'adult', color: 1, removed, createdAt: 1 });
const [sam, alex] = [person('sam'), person('alex')];
const show = (people: string[], answers: NotGoing[] = [], known = [sam, alex]) => {
  const calendar: LinkedCalendar = { id: 'c', name: 'Hockey', people, colorId: null, link: 'x', shown: true, byTime: false, createdAt: 1 };
  return toCalEvents(calendar, { events: read(event(...practice)) }, new Map(answers.map((a) => [a.id, a])), known);
};
const no = (of: ReturnType<typeof show>[number], ...ids: string[]): NotGoing =>
  ({ id: `c_${of.linked!.key}`, calendar: 'c', out: Object.fromEntries(ids.map((id) => [id, of.start])) });

test('everyone goes until a person says no, for one date only', () => {
  const all = show(['sam', 'alex']);
  expect(all.some((e) => isOut(e, null))).toBe(false);
  const some = show(['sam', 'alex'], [no(all[1]!, 'sam')]);
  expect(some.map((e) => [isOut(e, null), isOut(e, sam), isOut(e, alex)])).toEqual([[false, false, false], [false, true, false], [false, false, false], [false, false, false]]);
  expect(some.map(goingOf)).toEqual([['sam', 'alex'], ['alex'], ['sam', 'alex'], ['sam', 'alex']]);
  const none = show(['sam', 'alex'], [no(all[1]!, 'sam', 'alex')])[1]!;
  expect([isOut(none, null), isOut(none, alex), goingOf(none)]).toEqual([true, true, ['sam', 'alex']]);
});

test('the whole family has one answer, and a removed person has none', () => {
  const [first] = show([]);
  expect(first!.linked!.who).toEqual(['family']);
  expect(isOut(show([], [no(first!, 'family')])[0]!, alex)).toBe(true);
  const left = show(['sam', 'alex'], [no(first!, 'sam')], [sam, person('alex', true)])[0]!;
  expect([left.people, isOut(left, null)]).toEqual([['sam'], true]);
});

test('the answer stays when the event moves, and says so', () => {
  const [first] = show(['sam']);
  const answer = { ...no(first!, 'sam'), out: { sam: '2027-02-28T10:00:00.000Z' } };
  expect([show(['sam'], [no(first!, 'sam')])[0]!.linked!.hasMoved, show(['sam'], [answer])[0]!.linked!.hasMoved]).toEqual([false, true]);
  expect(isOut(show(['sam'], [answer])[0]!, null)).toBe(true);
  // The answer of another person, at the new time, does not hide it.
  expect(show(['sam', 'alex'], [{ ...answer, out: { ...answer.out, alex: first!.start } }])[0]!.linked!.hasMoved).toBe(true);
  // After "going" again there is nothing to check.
  expect(show(['sam'], [{ ...answer, out: {} }])[0]!.linked!.hasMoved).toBe(false);
});

test('in a month, an event that nobody goes to never takes the line of another one', () => {
  const four = show(['sam']);
  const outs = (n: number) => { const all = show(['sam'], four.slice(4 - n).map((e) => no(e, 'sam'))); return [linesOf(all, 3, null)].map(({ visible, more }) => [visible.length, more, visible.some((e) => isOut(e, null))])[0]; };
  expect(linesOf(four, 4, null)).toEqual({ visible: four, more: 0 });
  expect([outs(0), outs(1), outs(2)]).toEqual([[2, 2, false], [3, 0, false], [2, 2, false]]);
});
