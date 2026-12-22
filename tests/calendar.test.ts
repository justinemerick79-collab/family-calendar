import { expect, test } from 'vitest';
import { draftProblem, fromGoogle, readRepeat, toGoogle } from '../functions/src/google';
import type { CalEvent } from '../functions/src/types';
import { eventsOn, formFromEvent, formProblem, monthDays, moveStart, newForm, toDraft, toSeriesForm } from '../src/dates';
import { badgeText } from '../src/badges';
import { isChoreDone, type Chore, type Person } from '../src/lists';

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
  const series = timed('2026-02-03T15:00:00-08:00', '2026-02-03T16:00:00-08:00', { repeat: 'weekly' });
  const tapped = timed('2026-04-07T15:00:00-07:00', '2026-04-07T16:00:00-07:00', { seriesId: 'event1' });
  const form = { ...formFromEvent(tapped), startDay: '2026-04-08', endDay: '2026-04-08', startTime: '17:00', endTime: '18:00' };
  const result = toDraft(toSeriesForm({ ...form, repeat: 'weekly' }, tapped, series), 'America/Los_Angeles');
  expect(result).toMatchObject({ start: '2026-02-05T01:00:00.000Z', end: '2026-02-05T02:00:00.000Z', repeat: 'weekly' });
});

test('only rules the app can rebuild count as simple', () => {
  const read = (rule: string) => readRepeat([rule], '2026-12-22'); // a Tuesday
  expect(readRepeat(undefined, '2026-12-22')).toBe('none');
  expect(read('RRULE:FREQ=WEEKLY;BYDAY=TU')).toBe('weekly');
  expect(read('RRULE:FREQ=MONTHLY')).toBe('monthly');
  expect(read('RRULE:FREQ=WEEKLY;WKST=SU;INTERVAL=1')).toBe('weekly');
  for (const rule of ['WEEKLY;BYDAY=TU,TH', 'WEEKLY;INTERVAL=2', 'MONTHLY;BYDAY=4TU', 'DAILY;UNTIL=20270101', 'DAILY;COUNT=5']) {
    expect(read(`RRULE:FREQ=${rule}`)).toBe('custom');
  }
  expect(readRepeat(['RRULE:FREQ=DAILY', 'EXDATE:20261225'], '2026-12-22')).toBe('custom');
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

test('repeating chores reset by themselves', () => {
  const chore = (repeat: Chore['repeat'], doneOn: string | null): Chore => ({ id: 'c', text: 'x', who: '', repeat, doneOn, createdAt: 0 });
  expect(isChoreDone(chore('daily', '2026-12-20'), '2026-12-21')).toBe(false);
  expect(isChoreDone(chore('daily', '2026-12-21'), '2026-12-21')).toBe(true);
  expect(isChoreDone(chore('weekly', '2026-12-20'), '2026-12-26')).toBe(true); // Sunday to Saturday
  expect(isChoreDone(chore('weekly', '2026-12-26'), '2026-12-27')).toBe(false);
  expect(isChoreDone(chore('once', '2026-01-01'), '2026-12-21')).toBe(true);
  expect(isChoreDone(chore('once', null), '2026-12-21')).toBe(false);
});
