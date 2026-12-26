import { expect, test } from 'vitest';
import type { CalEvent } from '../functions/src/types';
import { newForm } from '../src/dates';
import { blocksOf, columnsOf, isLong } from '../src/dayGrid';
import type { Person } from '../src/lists';

// Run with TZ=America/Los_Angeles (see package.json) so clock changes are covered.
const event = (id: string, start: string, end: string, more: Partial<CalEvent> = {}): CalEvent =>
  ({ id, title: id, allDay: false, start: new Date(start).toISOString(), end: new Date(end).toISOString(), location: '', notes: '', repeat: 'none', ...more });
const person = (id: string): Person => ({ id, name: id, kind: 'child', color: 1, removed: false, createdAt: 1 });
const places = (events: CalEvent[], day: string) => blocksOf(events, day).map(({ event: e, top, height, lane, of }) => [e.id, top / 60, height / 60, lane, of]);

test('an event is in the column of each of its people, and in "Family" if none of them is there', () => {
  const at = ['2026-12-21T09:00', '2026-12-21T10:00'] as const;
  const events = [event('both', ...at, { people: ['sam', 'alex'] }), event('all', ...at), event('none', ...at, { people: [] }), event('gone', ...at, { people: ['old'] }), event('part', ...at, { people: ['old', 'sam'] })];
  const columns = columnsOf(events, [person('sam'), person('alex')]).map((c) => [c.person?.id, c.events.map((e) => e.id)]);
  expect(columns).toEqual([[undefined, ['all', 'none', 'gone']], ['sam', ['both', 'part']], ['alex', ['both']]]);
  expect(columnsOf(events, []).map((c) => c.events.length)).toEqual([5]);
});

test('events at the same time stand side by side, and the next ones get the full width again', () => {
  const day = '2026-12-21';
  const events = [
    event('a', `${day}T09:00`, `${day}T12:00`), event('b', `${day}T09:30`, `${day}T10:30`), event('c', `${day}T10:00`, `${day}T11:00`),
    // It takes the place that b has left.
    event('d', `${day}T10:30`, `${day}T11:30`),
    event('later', `${day}T12:00`, `${day}T13:00`),
  ];
  expect(places(events, day)).toEqual([['a', 9, 3, 0, 3], ['b', 9.5, 1, 1, 3], ['c', 10, 1, 2, 3], ['d', 10.5, 1, 1, 3], ['later', 12, 1, 0, 1]]);
});

test('a very short event keeps one line, and covers nothing', () => {
  const day = '2026-12-21';
  const events = [event('short', `${day}T09:00`, `${day}T09:05`), event('next', `${day}T09:15`, `${day}T10:15`), event('late', `${day}T23:50`, `${day}T23:55`), event('point', `${day}T15:00`, `${day}T15:00`)];
  expect(places(events, day)).toEqual([['short', 9, 0.5, 0, 2], ['next', 9.25, 1, 1, 2], ['point', 15, 0.5, 0, 1], ['late', 23.5, 0.5, 0, 1]]);
});

test('an event over midnight shows its own part on each day, and a long one is not between the hours', () => {
  const night = event('night', '2026-12-21T23:00', '2026-12-22T01:00');
  expect(places([night], '2026-12-21')).toEqual([['night', 23, 1, 0, 1]]);
  expect(places([night], '2026-12-22')).toEqual([['night', 0, 1, 0, 1]]);
  const untilMidnight = event('evening', '2026-12-21T22:00', '2026-12-22T00:00');
  expect(places([untilMidnight], '2026-12-21')).toEqual([['evening', 22, 2, 0, 1]]);
  expect(places([untilMidnight], '2026-12-22')).toEqual([]);
  const long = event('long', '2026-12-21T09:00', '2026-12-22T09:00');
  expect([isLong(long), isLong(event('almost', '2026-12-21T09:00', '2026-12-22T08:59'))]).toEqual([true, false]);
  expect(places([long], '2026-12-22')).toEqual([]);
});

test('on the days of a clock change, an event is at the hour that the clock shows', () => {
  expect(places([event('spring', '2027-03-14T09:00:00-07:00', '2027-03-14T10:00:00-07:00')], '2027-03-14')).toEqual([['spring', 9, 1, 0, 1]]);
  // 1:30 AM comes two times. The clock says 1:30 to 1:15.
  expect(places([event('fall', '2026-11-01T01:30:00-07:00', '2026-11-01T01:15:00-08:00'), event('noon', '2026-11-01T12:00:00-08:00', '2026-11-01T13:00:00-08:00')], '2026-11-01'))
    .toEqual([['fall', 1.5, 0.5, 0, 1], ['noon', 12, 1, 0, 1]]);
});

test('a tapped hour starts the form at that hour, also the last one of the day', () => {
  const now = new Date(2026, 11, 21, 9);
  expect(newForm('2026-12-25', now, { time: '15:00', people: ['sam'] })).toMatchObject({ startDay: '2026-12-25', startTime: '15:00', endDay: '2026-12-25', endTime: '16:00', people: ['sam'] });
  expect(newForm('2026-12-25', now, { time: '23:00', people: [] })).toMatchObject({ startTime: '23:00', endDay: '2026-12-26', endTime: '00:00' });
});
