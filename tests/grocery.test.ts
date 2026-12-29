import { expect, test } from 'vitest';
import type { CalEvent } from '../functions/src/types';
import { alsoIn, endOf, followRun, hasEnded, itemsIn, listName, newFor, openIn, type Grocery, type GroceryList } from '../src/grocery';

const item = (id: string, list?: string | null, more: Partial<Grocery> = {}): Grocery => ({ id, text: id, done: false, createdAt: 1, ...(list !== undefined && { list }), ...more });
const list = (id: string, more: Partial<GroceryList> = {}): GroceryList => ({ id, name: id, ends: '2027-01-04', createdAt: 1, seenAt: 100, run: null, ...more });
const run = (day: string, more: Partial<GroceryList> = {}) => list('run', { name: '', ends: '2026-12-31', run: { event: 'e1', day }, ...more });
const event = (start: string, end: string, allDay = false): CalEvent => ({ id: 'e1', title: 'Grocery run', allDay, start, end, location: '', notes: '', repeat: 'none' });
const ids = (items: Grocery[]) => items.map((i) => i.id);

test('old items, and those of a list that is gone, are in "Items we need" one time', () => {
  const items = [item('old'), item('none', null), item('costco', 'costco'), item('gone', 'ended'), item('bought', undefined, { done: true, createdAt: 0 })];
  const lists = [list('costco')];
  expect(ids(itemsIn(null, items, lists))).toEqual(['old', 'none', 'gone', 'bought']);
  expect(ids(itemsIn(lists[0]!, items, lists))).toEqual(['costco']);
  expect(ids(openIn(null, items, []))).toEqual(['old', 'none', 'costco', 'gone']);
});

test('a list ends after its last day, 7 days from the day that it was made', () => {
  expect(endOf('2026-12-28')).toBe('2027-01-04');
  expect([hasEnded(list('a'), '2027-01-04'), hasEnded(list('a'), '2027-01-05')]).toEqual([false, true]);
});

test('the name and the end of a list follow its run', () => {
  const planned = run('2026-12-30');
  expect([listName(planned), listName({ ...planned, name: 'Costco' }), listName(null)]).toEqual(['Grocery run, Wed, Dec 30', 'Costco', 'Items we need']);
  expect(followRun(planned, event('2026-12-30T17:00:00-08:00', '2026-12-30T18:00:00-08:00'))).toBeNull();
  const moved = followRun(planned, event('2027-01-01T17:00:00-08:00', '2027-01-01T18:00:00-08:00'))!;
  expect(moved).toEqual({ run: { event: 'e1', day: '2027-01-01' }, ends: '2027-01-02' });
  expect(listName({ ...planned, ...moved })).toBe('Grocery run, Fri, Jan 1');
  // Google's end of a whole day is the day after.
  expect(followRun(planned, event('2026-12-30', '2026-12-31', true))).toBeNull();
});

test('a late run has the same day on a device in another time zone', () => {
  const planned = run('2026-12-30');
  // 10 PM to midnight in Los Angeles, as a phone in New York gets it.
  const late = { ...event('2026-12-31T01:00:00-05:00', '2026-12-31T03:00:00-05:00'), timeZone: 'America/Los_Angeles' };
  expect(followRun(planned, late)).toBeNull();
  // The device of this test is in Los Angeles, and the event in New York.
  expect(followRun(planned, { ...late, timeZone: 'America/New_York' })).toEqual({ run: { event: 'e1', day: '2026-12-31' }, ends: '2027-01-01' });
});

test('only what came after the plan is new for a run', () => {
  const items = [item('left out', null, { createdAt: 50 }), item('eggs', null, { createdAt: 150 }), item('done', null, { createdAt: 150, done: true }), item('other', 'costco', { createdAt: 150 })];
  const lists = [run('2026-12-30'), list('costco')];
  expect(ids(newFor(lists[0]!, items, lists))).toEqual(['eggs']);
  expect(newFor({ ...lists[0]!, seenAt: 200 }, items, lists)).toEqual([]);
  expect(newFor(lists[1]!, items, lists)).toEqual([]);
});

test('says which other list has the same item, still to buy', () => {
  const lists = [list('costco')];
  const items = [item('1', 'costco', { text: 'Milk' }), item('2', null, { text: 'Eggs' }), item('3', 'costco', { text: 'Rice', done: true })];
  expect(alsoIn(' milk ', null, items, lists)?.id).toBe('costco');
  expect(alsoIn('eggs', lists[0]!, items, lists)).toBeNull();
  expect([alsoIn('eggs', null, items, lists), alsoIn('rice', null, items, lists), alsoIn('milk', lists[0]!, items, lists)]).toEqual([undefined, undefined, undefined]);
});
