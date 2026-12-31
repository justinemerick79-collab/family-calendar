import { expect, test } from 'vitest';
import { draftProblem, fromGoogle, toGoogle } from '../functions/src/google';
import type { CalEvent } from '../functions/src/types';
import { eventsOn, formFromEvent, formProblem, monthDays, moveStart, newForm, shortTime, timeRange, toDraft, toSeriesForm } from '../src/dates';
import { badgeText } from '../src/badges';
import { checksOf, type Chore, type ChoreRecord, choreWeek, EVERY_DAY, inOrder, isFinished, isLater, isOff, offRecord, readChore, recordId, turnFor } from '../src/chores';
import type { Person } from '../src/lists';
import { fromOtherRanges } from '../src/savedEvents';
import { goalFor, rewardId, rewardOwed, starsByDay, weekTotal, type Goal } from '../src/stars';

// Run with TZ=America/Los_Angeles (see package.json) so clock changes are covered.
const timed = (start: string, end: string, more: Partial<CalEvent> = {}): CalEvent => ({
  id: 'event1', title: 'Practice', allDay: false, start, end, location: '', notes: '', repeat: 'none', ...more,
});

test('month grids are whole weeks from Sunday', () => {
  const dec = monthDays('2026-12-21');
  expect([dec[0], dec.at(-1), dec.length]).toEqual(['2026-11-29', '2027-01-02', 35]);
  expect(monthDays('2027-05-10')).toHaveLength(42);
  expect(monthDays('2026-02-14')).toHaveLength(28);
  expect(monthDays('2026-03-08')[7]).toBe('2026-03-08');
});

test('an event shows on every day it covers, all-day first', () => {
  const late = timed('2026-12-21T22:00:00-08:00', '2026-12-22T00:00:00-08:00');
  const trip = timed('2026-12-21', '2026-12-23', { id: 'trip1', allDay: true });
  expect(eventsOn([late, trip], '2026-12-21').map((e) => e.id)).toEqual(['trip1', 'event1']);
  expect(eventsOn([late, trip], '2026-12-22').map((e) => e.id)).toEqual(['trip1']);
  expect(eventsOn([late, trip], '2026-12-23')).toEqual([]);
});

test('a week that was never loaded comes from the newest copies of its days', () => {
  const old = timed('2026-12-22T09:00:00-08:00', '2026-12-22T10:00:00-08:00', { title: 'Old' });
  const trip = timed('2026-12-23', '2026-12-26', { id: 'trip1', allDay: true });
  const ranges = {
    '2026-12-20/2026-12-24': { events: [old, trip], at: 1 },
    '2026-12-22/2026-12-23': { events: [{ ...old, title: 'New' }, trip], at: 3 },
    '2026-12-24/2026-12-27': { events: [trip], at: 2 },
  };
  expect(fromOtherRanges(ranges, '2026-12-21', '2026-12-27')).toEqual({ events: [{ ...old, title: 'New' }, trip], at: 1 });
  const moved = timed('2026-12-25T09:00:00-08:00', '2026-12-25T10:00:00-08:00', { title: 'Moved' });
  expect(fromOtherRanges({ ...ranges, '2026-12-24/2026-12-27': { events: [moved], at: 4 } }, '2026-12-21', '2026-12-27')?.events).toEqual([moved, trip]);
  // A day that nobody loaded must not look free.
  expect(fromOtherRanges(ranges, '2026-12-22', '2026-12-28')).toBeUndefined();
});

test('short times for a month', () => {
  expect(['00:00', '09:30', '12:00', '16:30'].map(shortTime)).toEqual(['12a', '9:30a', '12p', '4:30p']);
});

test('all-day end dates are inclusive in the form and exclusive in Google', () => {
  const trip = timed('2026-12-21', '2026-12-23', { allDay: true });
  const form = formFromEvent(trip);
  expect(form.endDay).toBe('2026-12-22');
  expect(toDraft(form, 'America/Los_Angeles')).toMatchObject({ start: '2026-12-21', end: '2026-12-23' });
});

test('moving the start keeps the length; an end before the start is refused', () => {
  const form = { ...newForm('2026-12-21', new Date(2026, 11, 21, 9)), title: 'x' };
  const moved = moveStart(form, '2026-12-22', '23:30');
  expect([moved.endDay, moved.endTime]).toEqual(['2026-12-23', '00:30']);
  expect(formProblem(moved)).toBeNull();
  expect(formProblem({ ...form, endTime: form.startTime })).toMatch(/end after/);
  expect(newForm('2026-12-21', new Date(2026, 11, 21, 23, 50))).toMatchObject({ startTime: '22:00', endTime: '23:00' });
});

test('editing a whole series moves its first date, and keeps the clock time across a clock change', () => {
  const series = timed('2026-02-03T15:00:00-08:00', '2026-02-03T16:00:00-08:00', { repeat: { unit: 'weekly', every: 1, days: [2] } });
  const tapped = timed('2026-04-07T15:00:00-07:00', '2026-04-07T16:00:00-07:00', { seriesId: 'event1' });
  const form = moveStart({ ...formFromEvent(tapped), repeat: series.repeat }, '2026-04-08', '17:00');
  const result = toDraft(toSeriesForm(form, tapped, series), 'America/Los_Angeles');
  expect(result).toMatchObject({ start: '2026-02-05T01:00:00.000Z', end: '2026-02-05T02:00:00.000Z', repeat: { unit: 'weekly', every: 1, days: [3] } });
});

test('what is sent to Google', () => {
  const draft = toDraft({ ...formFromEvent(timed('2026-12-21T15:00:00-08:00', '2026-12-21T16:00:00-08:00')) }, 'America/Los_Angeles');
  expect(toGoogle(draft, true)).toEqual({
    summary: 'Practice', location: '', description: '',
    start: { dateTime: '2026-12-21T23:00:00.000Z', timeZone: 'America/Los_Angeles' },
    end: { dateTime: '2026-12-22T00:00:00.000Z', timeZone: 'America/Los_Angeles' },
  });
  const changed = toGoogle({ ...draft, allDay: true, start: '2026-12-21', end: '2026-12-22', repeat: 'yearly', colorId: '9' }, false);
  expect(changed).toMatchObject({
    start: { date: '2026-12-21', dateTime: null, timeZone: null }, recurrence: ['RRULE:FREQ=YEARLY'], colorId: '9',
  });
  // An unknown pattern is left alone.
  expect(toGoogle(toDraft({ ...formFromEvent(timed(draft.start, draft.end)), repeat: 'custom' }, 'UTC'), false)).not.toHaveProperty('recurrence');
});

test('Google events are read, and bad drafts refused', () => {
  expect(fromGoogle({ id: 'abcde', start: { date: '2026-12-25' }, end: { date: '2026-12-26' } })).toMatchObject({
    title: '(No title)', allDay: true, repeat: 'none',
  });
  const good = toDraft({ ...newForm('2026-12-21', new Date(2026, 11, 21, 9)), title: 'x' }, 'UTC');
  expect(draftProblem(good)).toBeNull();
  expect(draftProblem({ ...good, title: ' ' })).toMatch(/title/);
  expect(draftProblem({ ...good, end: '2020-01-01T00:00:00Z' })).toMatch(/end after/);
  expect(draftProblem({ ...good, start: 'soon' })).toMatch(/not valid/);
  expect(draftProblem({ ...good, colorId: '12' })).toMatch(/color/);
  expect(draftProblem(undefined)).toMatch(/missing/);
});

test('a chore time is a mark on a new event, and a later save leaves it alone', () => {
  const draft = toDraft({ ...newForm('2026-12-21', new Date(2026, 11, 21, 9)), title: 'Chore time', allDay: false }, 'UTC');
  const read = (shared?: Record<string, string>) =>
    fromGoogle({ id: 'abcde', start: { dateTime: '2026-12-25T10:00:00Z' }, end: { dateTime: '2026-12-25T11:00:00Z' }, ...(shared && { extendedProperties: { shared } }) }).list;
  expect(toGoogle({ ...draft, list: 'chores' }, true).extendedProperties).toEqual({ shared: { list: 'chores' } });
  expect(toGoogle({ ...draft, people: undefined }, false)).not.toHaveProperty('extendedProperties');
  expect([read({ list: 'chores' }), read({ list: 'other' }), read()]).toEqual(['chores', undefined, undefined]);
  expect(draftProblem({ ...draft, list: 'chores' })).toBeNull();
  expect(draftProblem({ ...draft, list: 'other' as 'chores' })).toMatch(/chore time/);
  expect(draftProblem({ ...toDraft({ ...newForm('2026-12-21', new Date(2026, 11, 21, 9)), title: 'x', allDay: true }, 'UTC'), list: 'chores' })).toMatch(/chore time/);
});

test('a badge has the fewest letters that nobody else has', () => {
  const people = ['Alex', 'Anna', 'sam', 'Alan'].map((name, i): Person => ({ id: name, name, kind: 'child', color: 1, removed: i === 3, createdAt: i }));
  expect(people.slice(0, 3).map((p) => badgeText(p, people))).toEqual(['Al', 'An', 'S']);
  expect(badgeText(people[0]!, people.map((p) => ({ ...p, removed: false })))).toBe('Ale');
});

test('people travel as IDs in a hidden field, and are never lost by accident', () => {
  const draft = toDraft({ ...newForm('2026-12-21', new Date(2026, 11, 21, 9)), title: 'x' }, 'UTC');
  const read = (shared?: Record<string, string>) =>
    fromGoogle({ id: 'abcde', start: { date: '2026-12-25' }, end: { date: '2026-12-26' }, ...(shared && { extendedProperties: { shared } }) }).people;
  expect(toGoogle({ ...draft, people: ['p1', 'p2'] }, true).extendedProperties).toEqual({ shared: { people: 'p1,p2' } });
  expect(toGoogle({ ...draft, people: [] }, false).extendedProperties).toEqual({ shared: { people: '' } });
  // An older copy of the app sends no people, so the event keeps the ones that it has.
  expect(toGoogle({ ...draft, people: undefined }, false)).not.toHaveProperty('extendedProperties');
  expect(toGoogle(draft, true)).not.toHaveProperty('extendedProperties');
  expect(read({ people: 'p1,p2', other: 'x' })).toEqual(['p1', 'p2']);
  expect([read(), read({ people: '' })]).toEqual([undefined, undefined]);
  expect(draftProblem({ ...draft, people: ['p1'] })).toBeNull();
  expect(draftProblem({ ...draft, people: ['a,b'] })).toMatch(/not valid/);
  expect(draftProblem({ ...draft, people: Array(40).fill('x'.repeat(36)) })).toMatch(/Too many/);
});

const person = (name: string, more: Partial<Person> = {}): Person => ({ id: name.toLowerCase(), name, kind: 'child', color: 1, removed: false, createdAt: 0, ...more });
const chore = (more: Partial<Chore>): Chore => ({ id: 'c', text: 'x', people: ['alex'], when: 'days', date: null, days: [], part: 'any', stars: 1, from: '2026-01-01', finishedBy: {}, createdAt: 0, ...more });
const logOf = (c: Chore, due: string | null, doneOn: string, state: ChoreRecord['state'] = 'done') => {
  const id = recordId(c, 'alex', due);
  return new Map([[id, { id, choreId: c.id, person: 'alex', by: ['alex'], due, doneOn, state, text: c.text, at: 0 }]]);
};
const none = new Map<string, ChoreRecord>();

// 2026-12-21 is a Monday.
test('a missed chore is overdue until its next date, and never piles up', () => {
  const c = chore({ days: [1, 4] });
  const late = (day: string) => turnFor(c, 'alex', day, none)?.late;
  expect(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'].map(late)).toEqual([false, true, true, false, true]);
  expect(turnFor(c, 'alex', '2026-12-23', none)?.due).toBe('2026-12-21');
  expect(turnFor(chore({ days: EVERY_DAY }), 'alex', '2026-12-24', none)).toMatchObject({ due: '2026-12-24', late: false });
});

test('a chore that was done or skipped leaves the list until its next date', () => {
  const c = chore({ days: [1, 4] });
  expect(turnFor(c, 'alex', '2026-12-21', logOf(c, '2026-12-21', '2026-12-21'))).toMatchObject({ done: true });
  expect(turnFor(c, 'alex', '2026-12-22', logOf(c, '2026-12-21', '2026-12-21'))).toBeNull();
  expect(turnFor(c, 'alex', '2026-12-22', logOf(c, '2026-12-21', '2026-12-22'))).toMatchObject({ done: true, late: true });
  expect(turnFor(c, 'alex', '2026-12-21', logOf(c, '2026-12-21', '2026-12-21', 'skipped'))).toBeNull();
  expect(turnFor(c, 'alex', '2026-12-24', logOf(c, '2026-12-21', '2026-12-21'))).toMatchObject({ done: false });
  // The other child has a check of their own.
  expect(turnFor(c, 'sam', '2026-12-21', logOf(c, '2026-12-21', '2026-12-21'))).toMatchObject({ done: false });
});

test('after a day that was skipped, only the chores of that date are gone', () => {
  // Wednesday, December 23, was skipped.
  const record = offRecord('alex', '2026-12-23');
  const log = new Map([[record.id, record]]);
  const on = (c: Chore, day: string, who = 'alex') => turnFor(c, who, day, log);
  const wednesday = chore({ days: [3], people: ['alex', 'sam'] });
  expect(on(wednesday, '2026-12-24')).toBeNull();
  expect(on(wednesday, '2026-12-24', 'sam')).toMatchObject({ late: true });
  expect(on(wednesday, '2026-12-30')).toMatchObject({ late: false });
  expect(on(chore({ days: [2] }), '2026-12-24')).toMatchObject({ due: '2026-12-22', late: true });
  expect(on(chore({ when: 'week' }), '2026-12-24')).toMatchObject({ done: false });
  expect(on(chore({ when: 'once', date: '2026-12-23' }), '2026-12-24')).toMatchObject({ late: true });
  expect([isOff('alex', '2026-12-23', log), isOff('alex', '2026-12-24', log), isOff('sam', '2026-12-23', log)]).toEqual([true, false, false]);
  // What was done before the skip stays, with its star.
  const done = logOf(wednesday, '2026-12-23', '2026-12-23');
  expect(turnFor(wednesday, 'alex', '2026-12-23', new Map([...log, ...done]))).toMatchObject({ done: true });
  expect(weekTotal([record, { ...[...done.values()][0]!, stars: 1 }], 'alex', '2026-12-21')).toBe(1);
});

test('dates before a chore was made were not missed', () => {
  expect(turnFor(chore({ days: [1], from: '2026-12-22' }), 'alex', '2026-12-22', none)).toBeNull();
  expect(turnFor(chore({ days: [1], from: '2026-12-22' }), 'alex', '2026-12-28', none)).toMatchObject({ late: false });
});

test('a chore for any time this week starts again on Monday and is never overdue', () => {
  expect(['2026-12-21', '2026-12-27', '2026-12-28'].map(choreWeek)).toEqual(['2026-12-21', '2026-12-21', '2026-12-28']);
  const c = chore({ when: 'week' });
  const sunday = logOf(c, '2026-12-21', '2026-12-27');
  expect(turnFor(c, 'alex', '2026-12-27', sunday)).toMatchObject({ done: true });
  expect(turnFor(c, 'alex', '2026-12-28', sunday)).toMatchObject({ done: false, late: false });
  expect(turnFor(c, 'alex', '2026-12-27', none)).toMatchObject({ late: false });
});

test('a one-time chore waits for its date, then stays until it is done', () => {
  const c = chore({ when: 'once', date: '2026-12-21' });
  expect(turnFor(c, 'alex', '2026-12-20', none)).toBeNull();
  expect(turnFor(c, 'alex', '2027-03-01', none)).toMatchObject({ late: true, done: false });
  const done = { ...c, finishedBy: { alex: '2026-12-22' } };
  expect(turnFor(done, 'alex', '2026-12-22', none)).toMatchObject({ done: true });
  expect(turnFor(done, 'alex', '2026-12-23', none)).toBeNull();
  expect(turnFor(chore({ when: 'once' }), 'alex', '2027-03-01', none)).toMatchObject({ late: false });
  const people = [person('Alex'), person('Sam')];
  expect(isFinished(done, people)).toBe(true);
  expect(isFinished({ ...done, people: ['alex', 'sam'] }, people)).toBe(false);
});

test('chores for later in the day come last, and late ones first', () => {
  const at = (hour: number) => new Date(2026, 11, 21, hour);
  const turns = [chore({ id: 'e', part: 'evening' }), chore({ id: 'm', part: 'morning' }), chore({ id: 'l', when: 'once', date: '2026-12-20', part: 'evening' })]
    .map((c) => turnFor({ ...c, days: EVERY_DAY }, 'alex', '2026-12-21', none)!);
  expect([9, 11, 12, 16, 17].map((h) => isLater(turns[0]!, at(h)))).toEqual([true, true, true, true, false]);
  expect(isLater(turns[1]!, at(15))).toBe(false);
  expect([...turns].sort(inOrder(at(9))).map((t) => t.chore.id)).toEqual(['l', 'm', 'e']);
});

test('chores made before people were added are read correctly', () => {
  const people = [person('Alex'), person('Old', { removed: true })];
  const old = { id: 'c', text: 'Feed the cat', createdAt: Date.parse('2026-12-01T20:00:00Z') };
  expect(readChore({ ...old, who: 'alex', repeat: 'daily', doneOn: null }, people)).toMatchObject({ people: ['alex'], when: 'days', days: EVERY_DAY, text: 'Feed the cat' });
  expect(readChore({ ...old, who: 'Uncle', repeat: 'weekly', doneOn: null }, people)).toMatchObject({ people: [], when: 'week', text: 'Uncle: Feed the cat' });
  expect(readChore({ ...old, who: '', repeat: 'once', doneOn: '2026-12-02' }, people)).toMatchObject({ when: 'once', date: null, finishedBy: { any: '2026-12-02' } });
  expect(checksOf(chore({ people: ['old'] }), people)).toEqual(['any']);
});

const star = (doneOn: string, more: Partial<ChoreRecord> = {}): ChoreRecord =>
  ({ id: doneOn, choreId: 'c', person: 'alex', by: ['alex'], due: doneOn, doneOn, state: 'done', stars: 1, text: 'x', at: 0, ...more });

test('stars count from Monday to Sunday, on the day a chore was finished', () => {
  // Due on Sunday the 27th, finished on Monday the 28th.
  const records = [star('2026-12-21'), star('2026-12-27', { stars: 2 }), star('2026-12-28', { due: '2026-12-27', stars: 3 })];
  expect(['2026-12-21', '2026-12-28', '2027-01-04'].map((week) => weekTotal(records, 'alex', week))).toEqual([3, 3, 0]);
  expect(starsByDay(records, 'alex', '2026-12-21').map((d) => d.stars)).toEqual([1, 0, 0, 0, 0, 0, 2]);
});

test('only the child who did it gets stars, and only for done chores and bonuses', () => {
  const day = '2026-12-21';
  const records = [star(day, { person: 'any', by: ['sam'], stars: 2 }), star(day, { state: 'skipped', by: [] }), star(day, { state: 'bonus', choreId: '' }), star(day, { state: 'rewarded', stars: 0 }), star(day, { stars: undefined })];
  expect([weekTotal(records, 'alex', day), weekTotal(records, 'sam', day)]).toEqual([1, 2]);
});

test('a new goal does not change the weeks before it', () => {
  const goal = (from: string, stars: number, paused = false): Goal => ({ id: from, personId: 'alex', from, stars, reward: 'Movie', paused });
  const goals = [goal('2026-12-28', 20), goal('2026-12-14', 1)];
  expect(['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04'].map((week) => goalFor(goals, 'alex', week)?.stars)).toEqual([undefined, 1, 1, 20, 20]);
  const records = [star('2026-12-22')];
  expect(rewardOwed(records, goals, 'alex', '2026-12-21')).toMatchObject({ stars: 1 });
  expect(rewardOwed(records, goals, 'alex', '2026-12-28')).toBeNull();
  const given = { ...star('2026-12-28', { state: 'rewarded' }), id: rewardId('alex', '2026-12-21') };
  expect(rewardOwed([...records, given], goals, 'alex', '2026-12-21')).toBeNull();
  // With no reward there is nothing to give.
  expect(rewardOwed(records, [{ ...goal('2026-12-14', 1), reward: '' }], 'alex', '2026-12-21')).toBeNull();
  expect(rewardOwed(records, [goal('2026-12-14', 1, true)], 'alex', '2026-12-21')).toBeNull();
});

test('a time range says AM or PM once only when that is clear', () => {
  const range = (start: string, end: string) => timeRange({ allDay: false, start: new Date(start).toISOString(), end: new Date(end).toISOString() } as CalEvent);
  expect(range('2026-12-22T09:30', '2026-12-22T10:15')).toBe('9:30 – 10:15 AM');
  expect(range('2026-12-22T11:00', '2026-12-22T13:00')).toBe('11 AM – 1 PM');
  expect(range('2026-12-22T09:00', '2026-12-23T10:00')).toBe('9 AM – 10 AM');
  expect(range('2026-12-22T16:00', '2026-12-22T16:00')).toBe('4 PM');
});
