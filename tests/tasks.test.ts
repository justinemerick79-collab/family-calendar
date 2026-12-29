import { expect, test } from 'vitest';
import { EVERY_DAY, offRecord, readChore, recordId, type ChoreRecord, type StoredChore } from '../src/chores';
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
