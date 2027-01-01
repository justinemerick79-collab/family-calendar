import { expect, test } from 'vitest';
import type { CalEvent } from '../functions/src/types';
import { choreDays, choreTimeAt, choreTimes, countChores, countText, isChoreTime } from '../src/choreTime';
import { EVERY_DAY, offRecord, readChore, recordId, turnFor, type ChoreRecord, type StoredChore } from '../src/chores';
import type { Person } from '../src/lists';
import { routineRecord, type Routine } from '../src/routines';
import { countTasks, tasksText } from '../src/tasks';

const today = '2026-12-28';
const person = (id: string, removed = false): Person => ({ id, name: id, kind: 'child', color: 1, removed, createdAt: 1 });
const people = [person('sam'), person('alex'), person('old', true)];
const chore = (id: string, more: Partial<StoredChore>) => readChore({ id, text: id, createdAt: 1, when: 'days', days: EVERY_DAY, from: '2026-12-01', part: 'any', people: [], ...more }, people);
const chores = [chore('table', { people: ['sam', 'alex'] }), chore('cat', {}), chore('books', { when: 'once', date: '2026-12-20', people: ['alex'] }), chore('later', { when: 'once', date: '2026-12-30' })];
const routine: Routine = { id: 'r', people: ['alex'], part: 'evening', days: EVERY_DAY, steps: [{ id: 'a', text: 'a', picture: '' }, { id: 'b', text: 'b', picture: '' }], stars: 1, createdAt: 1 };
const count = (records: ChoreRecord[], only: Person | null = null) =>
  countTasks({ chores, routines: [routine], people, log: new Map(records.map((r) => [r.id, r])), hasSchool: () => true }, only, today);
const done = (id: string, who: string): ChoreRecord => ({ ...offRecord(who, today), id: recordId(chores.find((c) => c.id === id)!, who, today), state: 'done' });

test('the tasks left today: each person of a chore, late ones, and a routine as one', () => {
  expect(count([])).toEqual({ left: 5, all: 5 });
  expect(count([done('table', 'sam')])).toEqual({ left: 4, all: 5 });
  const half = { ...routineRecord(routine, 'alex', today), checked: { a: true as const } };
  expect(count([half]).left).toBe(5);
  expect(count([{ ...half, checked: { a: true, b: true } }]).left).toBe(4);
});

test('the tasks of a skipped day do not count, and one person sees their own and those for anyone', () => {
  expect(count([offRecord('alex', today)])).toEqual({ left: 2, all: 2 });
  expect(count([], people[0]!)).toEqual({ left: 2, all: 2 });
  expect(count([], people[1]!)).toEqual({ left: 4, all: 4 });
});

test('the words of the line', () => {
  expect([{ left: 3, all: 5 }, { left: 1, all: 1 }, { left: 0, all: 2 }, { left: 0, all: 0 }].map(tasksText)).toEqual(['3 tasks left today', '1 task left today', 'All tasks done', null]);
});

const event = (more: Partial<CalEvent>): CalEvent => ({ id: 'e', title: 'Chore time', allDay: false, start: '2026-12-28T10:00:00-08:00', end: '2026-12-28T11:00:00-08:00', location: '', notes: '', repeat: 'none', ...more });

test('a chore time is on from its start to its end, and only an event with the mark is one', () => {
  const at = (time: string, events = [event({ list: 'chores' })]) => choreTimeAt(events, new Date(`2026-12-28T${time}-08:00`))?.id ?? null;
  expect([at('09:59:59'), at('10:00:00'), at('10:59:59'), at('11:00:00')]).toEqual([null, 'e', 'e', null]);
  expect(at('10:30:00', [event({})])).toBeNull();
  expect(isChoreTime(event({}))).toBe(false);
});

test('a chore at chore time is due on a chore day only, is never late, and the board counts it with a one-time task of today', () => {
  const forTime = [chore('dishes', { when: 'time', days: [], people: ['sam', 'alex'] }), chore('car', { when: 'once', date: today, people: ['alex'] }), ...chores];
  const isChoreDay = (day: string): boolean => day === today;
  const counted = (records: ChoreRecord[], on = isChoreDay) => countChores(forTime, people, new Map(records.map((r) => [r.id, r])), () => true, today, on);
  const check = (id: string, who: string, state: ChoreRecord['state'] = 'done'): ChoreRecord => ({ ...offRecord(who, today), id: recordId(forTime.find((c) => c.id === id)!, who, today), state });
  // Two people for the dishes, and the car. The tasks for each day are not on the board.
  expect(counted([])).toEqual({ done: 0, all: 3 });
  expect(counted([check('dishes', 'sam'), check('dishes', 'alex')])).toEqual({ done: 2, all: 3 });
  expect(counted([check('dishes', 'sam', 'skipped')])).toEqual({ done: 0, all: 2 });
  // A person who skips the day is not on the board.
  expect(counted([offRecord('alex', today)])).toEqual({ done: 0, all: 1 });
  // With no chore time on the calendar, only the one-time task is left.
  expect(counted([], () => false)).toEqual({ done: 0, all: 1 });
  // The day after a chore day that was missed: nothing is late.
  expect(turnFor(forTime[0]!, 'sam', '2026-12-29', new Map(), () => true, isChoreDay)).toBeNull();
  expect([{ done: 3, all: 8 }, { done: 0, all: 0 }, null].map(countText)).toEqual(['3 of 8 done', '', '']);
});

test('the chore days come from the chore times on the calendar', () => {
  const times = choreTimes([
    event({ id: 'b', list: 'chores', start: '2026-12-30T15:00:00-08:00', end: '2026-12-30T17:00:00-08:00' }),
    event({ id: 'no mark' }),
    event({ id: 'all day', list: 'chores', allDay: true, start: '2026-12-29', end: '2026-12-30' }),
    event({ id: 'a', list: 'chores' }),
  ]);
  expect(times.map((e) => e.id)).toEqual(['a', 'b']);
  expect([...choreDays(times)]).toEqual(['2026-12-28', '2026-12-30']);
});
