import { expect, test } from 'vitest';
import type { CalEvent } from '../functions/src/types';
import { arrive, endOf, endOfList, eventTitle, followRun, hasEnded, inOrder, isSame, isShopping, isTooOld, itemsIn, listName, newFor, oldDraft, openIn, readTyped, runOf, startDraft, withCopies, type Grocery, type GroceryList } from '../src/grocery';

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
  const same = event('2026-12-30T17:00:00-08:00', '2026-12-30T18:00:00-08:00');
  // A list from before 2026-12-30 learns its time one time. After that, other words for the same moment change nothing.
  const timed = { ...planned, ...followRun(planned, same)! };
  expect(timed.run).toEqual({ event: 'e1', day: '2026-12-30', start: '2026-12-31T01:00:00.000Z' });
  expect(followRun(timed, event('2026-12-31T01:00:00Z', '2026-12-31T02:00:00Z'))).toBeNull();
  expect(followRun(timed, event('2026-12-30T18:00:00-08:00', '2026-12-30T19:00:00-08:00'))!.run!.start).toBe('2026-12-31T02:00:00.000Z');
  const moved = followRun(planned, event('2027-01-01T17:00:00-08:00', '2027-01-01T18:00:00-08:00'))!;
  expect(moved).toEqual({ run: { event: 'e1', day: '2027-01-01', start: '2027-01-02T01:00:00.000Z' }, ends: '2027-01-02' });
  expect(listName({ ...planned, ...moved })).toBe('Grocery run, Fri, Jan 1');
  // Google's end of a whole day is the day after.
  expect(followRun(planned, event('2026-12-30', '2026-12-31', true))).toEqual({ run: { event: 'e1', day: '2026-12-30', start: '2026-12-30' }, ends: '2026-12-31' });
});

test('a late run has the same day on a device in another time zone', () => {
  const planned = run('2026-12-30');
  // 10 PM to midnight in Los Angeles, as a phone in New York gets it.
  const late = { ...event('2026-12-31T01:00:00-05:00', '2026-12-31T03:00:00-05:00'), timeZone: 'America/Los_Angeles' };
  expect(followRun(planned, late)).toMatchObject({ run: { day: '2026-12-30' }, ends: '2026-12-31' });
  // The device of this test is in Los Angeles, and the event in New York.
  expect(followRun(planned, { ...late, timeZone: 'America/New_York' })).toMatchObject({ run: { day: '2026-12-31' }, ends: '2027-01-01' });
});

test('only what came after the plan is new for a run', () => {
  const items = [item('left out', null, { createdAt: 50 }), item('eggs', null, { createdAt: 150 }), item('done', null, { createdAt: 150, done: true }), item('other', 'costco', { createdAt: 150 })];
  const lists = [run('2026-12-30'), list('costco')];
  expect(ids(newFor(lists[0]!, items, lists))).toEqual(['eggs']);
  expect(newFor({ ...lists[0]!, seenAt: 200 }, items, lists)).toEqual([]);
  expect(newFor(lists[1]!, items, lists)).toEqual([]);
});

test('capitals, spaces and a simple plural are the same item, and nothing more', () => {
  const same = [['Eggs', 'eggs'], ['egg', 'Eggs'], [' Milk ', 'milk'], ['tomato', 'Tomatoes'], ['Berry', 'berries'], ['box', 'boxes'], ['olive', 'olives'], ['Oat  milk', 'oat milk'], ['peach', 'peaches'], ['apple', 'Apples']];
  const other = [['Brown eggs', 'Eggs'], ['Milk', '2 milk'], ['tap', 'tape'], ['pea', 'pear'], ['pin', 'pine'], ['Glass', 'Gla'], ['oat', 'oat milk'], ['bay', 'baies'], ['can', 'candy'], ['rice', 'ricees']];
  for (const [a, b] of same) expect([a, b, isSame(a!, b!), isSame(b!, a!)]).toEqual([a, b, true, true]);
  for (const [a, b] of other) expect([a, b, isSame(a!, b!), isSame(b!, a!)]).toEqual([a, b, false, false]);
});

test('two phones that add the same item make one line, and both go together', () => {
  const items = [item('1', null, { text: 'Eggs', done: true }), item('2', null, { text: 'egg', createdAt: 2 }), item('3', 'costco', { text: 'Eggs' }), item('4', null, { text: 'Milk' })];
  const lists = [list('costco')];
  // It is still to buy if one of the two is.
  expect(ids(itemsIn(null, items, lists))).toEqual(['4', '2']);
  expect(ids(withCopies([items[1]!], items, lists))).toEqual(['1', '2']);
});

test('what is there already does not arrive a second time', () => {
  const lists = [list('costco')];
  const items = [item('1', 'costco', { text: 'Eggs' }), item('2', 'costco', { text: 'Milk' }), item('3', null, { text: 'egg' })];
  const { moves, gone } = arrive([items[0]!, items[1]!], null, items, lists);
  expect([ids(moves), ids(gone)]).toEqual([['2'], ['1']]);
});

test('a typed word is found here, in "Items we need", or on another list', () => {
  const lists = [list('costco'), list('party')];
  const items = [item('1', 'costco', { text: 'Milk' }), item('2', null, { text: 'Eggs' }), item('3', 'costco', { text: 'Rice', done: true })];
  expect(readTyped('milk', lists[0]!, items, lists)).toMatchObject({ kind: 'here', item: { id: '1' } });
  expect(readTyped('rice', lists[0]!, items, lists)).toMatchObject({ kind: 'here', item: { id: '3' } });
  expect(readTyped('egg', lists[0]!, items, lists)).toMatchObject({ kind: 'take', item: { id: '2' } });
  expect(readTyped('egg', undefined, items, lists)).toMatchObject({ kind: 'take' });
  expect(readTyped('milk', null, items, lists)).toMatchObject({ kind: 'other', list: { id: 'costco' } });
  expect(readTyped('milk', lists[1]!, items, lists)).toMatchObject({ kind: 'other' });
  // Bought is not on its way any more.
  expect(readTyped('rice', null, items, lists)).toEqual({ kind: 'new' });
  expect(readTyped('milk', null, items, [])).toMatchObject({ kind: 'here' });
});

test('a run starts at its time, and stays on while an item is crossed off', () => {
  const at = (time: string) => new Date(`2026-12-30T${time}:00-08:00`);
  const timed = run('2026-12-30', { run: { event: 'e1', day: '2026-12-30', start: '2026-12-30T18:00:00.000Z' } });
  expect([isShopping(timed, [], at('09:59')), isShopping(timed, [], at('10:00'))]).toEqual([false, true]);
  expect(isShopping(timed, [item('a', 'run', { done: true })], at('09:00'))).toBe(true);
  // All day, and a run from before 2026-12-30.
  for (const start of ['2026-12-30', undefined]) {
    const day = run('2026-12-30', { run: { event: 'e1', day: '2026-12-30', start } });
    expect([isShopping(day, [], new Date('2026-12-29T23:59:00-08:00')), isShopping(day, [], at('00:00'))]).toEqual([false, true]);
  }
  expect([isShopping(null, [item('a', null, { done: true })], at('10:00')), isShopping(list('a'), [], at('10:00'))]).toEqual([false, false]);
  expect(inOrder([], [list('costco'), timed], at('10:00')).map((l) => l?.id ?? null)).toEqual(['run', null, 'costco']);
});

test('"Start now" makes an event in this hour', () => {
  const now = new Date('2026-12-30T16:40:00-08:00');
  expect(startDraft(null, null, now, 'America/Los_Angeles')).toMatchObject({ title: 'Grocery run', allDay: false, start: '2026-12-31T00:00:00.000Z', end: '2026-12-31T01:00:00.000Z', people: [], location: '' });
  expect(eventTitle(list('Costco'))).toBe('Grocery run: Costco');
  // The last hour of the day ends at midnight, and the list stays until the end of the next day.
  const late = startDraft(null, null, new Date('2026-12-30T23:40:00-08:00'), 'America/Los_Angeles');
  expect(late).toMatchObject({ start: '2026-12-31T07:00:00.000Z', end: '2026-12-31T08:00:00.000Z' });
  expect(followRun(run('2026-01-01'), { id: 'e1', ...late })).toMatchObject({ run: { day: '2026-12-30' }, ends: '2026-12-31' });
});

test('"Start now" moves a planned event with all that it has, and Undo gives its time back', () => {
  const now = new Date('2026-12-30T16:40:00-08:00');
  const zone = 'America/Los_Angeles';
  const planned: CalEvent = { ...event('2027-01-02T10:15:00-08:00', '2027-01-02T12:15:00-08:00'), location: 'Corner store', notes: 'Bags', people: ['sam'], colorId: '10', remind: 'all' };
  const draft = startDraft(list('Costco'), planned, now, zone);
  expect(draft).toMatchObject({ title: 'Grocery run', location: 'Corner store', notes: 'Bags', people: ['sam'], colorId: '10', start: '2026-12-31T00:00:00.000Z', end: '2026-12-31T02:00:00.000Z' });
  // Not sent, so Google keeps them.
  expect('repeat' in draft || 'remind' in draft).toBe(false);
  expect(oldDraft(planned, zone)).toMatchObject({ start: '2027-01-02T18:15:00.000Z', end: '2027-01-02T20:15:00.000Z' });
  const day = event('2027-01-02', '2027-01-03', true);
  expect(startDraft(null, day, now, zone)).toMatchObject({ allDay: false, start: '2026-12-31T00:00:00.000Z', end: '2026-12-31T01:00:00.000Z' });
  expect(oldDraft(day, zone)).toMatchObject({ allDay: true, start: '2027-01-02', end: '2027-01-03' });
});

test('the end of a list keeps what was bought, and gives the rest back one time', () => {
  const eggs = list('run', { run: { event: 'e1', day: '2026-12-30' }, name: '' });
  let items = [item('1', null, { text: 'Eggs' }), item('2', 'run', { text: 'egg' }), item('3', 'run', { text: 'Milk', done: true }), item('4', 'run', { text: 'Rice' })];
  const { archive, removed, back } = endOfList(eggs, items, [eggs], 5);
  expect(archive).toEqual({ id: 'run', name: 'Grocery run, Wed, Dec 30', day: '2026-12-30', endedAt: 5, hadRun: true, items: [{ text: 'egg', bought: false }, { text: 'Rice', bought: false }, { text: 'Milk', bought: true }] });
  expect([ids(removed), back]).toEqual([['2', '3'], 2]);
  // Ten runs on which nobody buys the eggs, while somebody types them again each time.
  items = [item('1', null, { text: 'Eggs' })];
  for (let n = 0; n < 10; n++) {
    items = [...items.map((i) => ({ ...i, list: 'run' })), item(`new${n}`, null, { text: 'eggs' })];
    const gone = endOfList(eggs, items, [eggs], n).removed;
    items = items.filter((i) => !gone.includes(i));
  }
  expect(items).toHaveLength(1);
  expect(endOfList(list('empty'), [], [], 1).archive).toBeNull();
  // Two devices make the same document.
  expect(endOfList(eggs, [item('2', 'run')], [eggs], 6).archive!.id).toBe(archive!.id);
});

test('an archived list goes away after a year', () => {
  const old = (day: string) => ({ id: 'a', name: 'a', day, endedAt: Date.parse(`${day}T12:00:00-08:00`), hadRun: true, items: [] });
  expect([isTooOld(old('2025-12-29'), '2026-12-30'), isTooOld(old('2025-12-31'), '2026-12-30')]).toEqual([true, false]);
});

test('two runs on one day have their time in the name', () => {
  const at = (id: string, hour: string) => list(id, { name: '', run: runOf({ ...event(`2026-12-30T${hour}:00:00-08:00`, `2026-12-30T${hour}:30:00-08:00`), id }) });
  const two = [at('a', '10'), at('b', '16')];
  expect(two.map((l) => listName(l, two))).toEqual(['Grocery run, Wed, Dec 30, 10 AM', 'Grocery run, Wed, Dec 30, 4 PM']);
  expect(listName(two[0]!, [two[0]!])).toBe('Grocery run, Wed, Dec 30');
});
