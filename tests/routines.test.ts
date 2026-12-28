import { expect, test } from 'vitest';
import { EVERY_DAY, type ChoreRecord } from '../src/chores';
import { pictureOf } from '../src/pictures';
import { isFull, isNow, isOpen, renewed, routineRecord, routinesFor, SCHOOL_DAYS, type Routine } from '../src/routines';
import { weekTotal } from '../src/stars';

// 2027-01-13 is a Wednesday.
const day = '2027-01-13';
const at = (time: string) => new Date(`${day}T${time}:00`);
const step = (id: string) => ({ id, text: id, picture: '' });
const morning: Routine = { id: 'r', people: ['alex', 'riley'], part: 'morning', days: EVERY_DAY, steps: ['a', 'b', 'c', 'd', 'e'].map(step), stars: 1, createdAt: 1 };
const record = (done: string, more: Partial<ChoreRecord> = {}, routine = morning): ChoreRecord =>
  ({ ...routineRecord(routine, 'alex', day), at: at('07:20').getTime(), checked: Object.fromEntries([...done].map((id) => [id, true as const])), ...more });
const turn = (records: ChoreRecord[], routine = morning, person = 'alex', today = day) =>
  routinesFor([routine], person, today, new Map(records.map((r) => [r.id, r])))[0]!;
const count = (t: ReturnType<typeof turn>) => [t.steps.filter((s) => s.done).length, t.steps.length];
const stars = (r: ChoreRecord) => weekTotal([r], 'alex', '2027-01-11');

test('a routine is open in its part of the day, and quiet after it', () => {
  const t = turn([record('ab')]);
  expect(count(t)).toEqual([2, 5]);
  expect([isOpen(t, at('07:20')), isOpen(t, at('12:15'))]).toEqual([true, false]);
  expect(isOpen(turn([], { ...morning, part: 'evening' }), at('07:20'))).toBe(false);
  expect(isOpen(turn([], { ...morning, part: 'evening' }), at('17:00'))).toBe(true);
});

test('a routine that someone is doing stays open for 10 minutes after the last check', () => {
  const t = turn([record('ab', { at: at('11:58').getTime() })]);
  expect([isNow(t, at('12:07')), isNow(t, at('12:08'))]).toEqual([true, false]);
  // A finished one only settles, as in its own part of the day.
  const late = turn([record('abcde', { at: at('12:03').getTime() })]);
  expect([isOpen(late, new Date(at('12:03').getTime() + 4000)), isOpen(late, at('12:04'))]).toEqual([true, false]);
});

test('a finished routine folds a moment after the last check', () => {
  const t = turn([record('abcde')]);
  expect(t.full).toBe(true);
  expect([isOpen(t, new Date(at('07:20').getTime() + 4000)), isOpen(t, new Date(at('07:20').getTime() + 5000))]).toEqual([true, false]);
});

test('stars come once, with all steps, and go away when one is opened again', () => {
  expect([stars(record('abcd')), stars(record('abcde')), stars(record('abde'))]).toEqual([0, 1, 0]);
  expect(weekTotal([record('abcde')], 'riley', '2027-01-11')).toBe(0);
  // Nothing to do is not everything done.
  expect(isFull(record('', { need: [] }))).toBe(false);
});

test('a change of the routine leaves earned stars alone', () => {
  const changed = { ...morning, stars: 3, steps: [...morning.steps, step('f')] };
  const finished = record('abcde');
  expect(renewed(changed, [finished], day)).toEqual([]);
  expect(stars(finished)).toBe(1);
  const t = turn([finished], changed);
  expect([t.full, ...count(t)]).toEqual([true, 5, 5]);
  // The next day has the new step.
  expect(count(turn([finished], changed, 'alex', '2027-01-14'))).toEqual([0, 6]);
});

test('when a parent removes the last open step, the routine is done', () => {
  const changed = { ...morning, steps: morning.steps.slice(0, 4) };
  const [next] = renewed(changed, [record('abcd'), record('ab', { doneOn: '2027-01-12' })], day);
  expect(renewed(changed, [record('abcd'), record('ab', { doneOn: '2027-01-12' })], day)).toHaveLength(1);
  // The checks are not in the change: the database keeps them.
  expect(next!.checked).toBeUndefined();
  expect(stars({ ...next!, checked: record('abcd').checked! })).toBe(1);
});

test('a routine shows only on its days, and each day starts clean', () => {
  const log = new Map([[record('abcde').id, record('abcde')]]);
  const school = { ...morning, days: SCHOOL_DAYS };
  expect(routinesFor([school], 'alex', '2027-01-15', log)).toHaveLength(1);
  expect(routinesFor([school], 'alex', '2027-01-16', log)).toEqual([]);
  expect(count(turn([...log.values()], morning, 'alex', '2027-01-14'))).toEqual([0, 5]);
  expect(count(turn([...log.values()], morning, 'riley'))).toEqual([0, 5]);
});

test('the routines of a day are in its order, older first', () => {
  const list = (['evening', 'morning', 'afternoon', 'morning'] as const).map((part, i) => ({ ...morning, id: `${part}${i}`, part, createdAt: 9 - i }));
  expect(routinesFor(list, 'alex', day, new Map()).map((t) => t.routine.id)).toEqual(['morning3', 'morning1', 'afternoon2', 'evening0']);
});

test('the words of a step bring up a drawing', () => {
  const named = (text: string, picture = '') => pictureOf({ text, picture });
  expect(Object.fromEntries(['Brush teeth', 'Brush your hair', 'Make the bed', 'Go to bed', 'Get dressed', 'Dirty clothes in the hamper', 'Set the table', 'Tablet off',
    'Put on shoes', 'Fill the water bottle', 'Feed the cat', 'Give the dog water', 'Read together', 'Pack your lunch', 'Pack the backpack', 'Zzz', ''].map((t) => [t, named(t)]))).toEqual({
    'Brush teeth': 'teeth', 'Brush your hair': 'hair', 'Make the bed': 'bed', 'Go to bed': 'sleep', 'Get dressed': 'clothes', 'Dirty clothes in the hamper': 'laundry',
    'Set the table': 'table', 'Tablet off': 'screen', 'Put on shoes': 'shoes', 'Fill the water bottle': 'bottle', 'Feed the cat': 'pet', 'Give the dog water': 'pet', 'Read together': 'book',
    'Pack your lunch': 'lunch', 'Pack the backpack': 'backpack', Zzz: null, '': null,
  });
  // A choice stays when the words change. A drawing that this version does not know is a letter.
  expect([named('Brush teeth', 'music'), named('Brush teeth', 'letter'), named('Brush teeth', 'rocket')]).toEqual(['music', null, null]);
});
