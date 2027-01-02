import { expect, test } from 'vitest';
import type { CalEvent } from '../functions/src/types';
import { choreDays, choreTimeAt, choreTimes, countChores, countText, isChoreTime } from '../src/choreTime';
import { EVERY_DAY, offRecord, readChore, recordId, turnFor, type ChoreRecord, type StoredChore } from '../src/chores';
import type { Person } from '../src/lists';
import { routineRecord, type Routine } from '../src/routines';
import { balanceOf, barOf, medalText, bonusChanges, householdBalance, isMissing, partsOf, prizesOf, readStars, savingOf, savingText, totalsFor, weeksToClose, type BonusFacts, type BookEntry, type Prize } from '../src/stars';
import { countTasks, tasksOf, tasksText } from '../src/tasks';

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

test('a medal has a star for each task of the child today, the done ones first, and none for "Anyone" or a skipped day', () => {
  const of = (records: ChoreRecord[], child = 'alex') => tasksOf({ chores, routines: [routine], people, log: new Map(records.map((r) => [r.id, r])), hasSchool: () => true }, child, today);
  expect(of([])).toEqual([false, false, false]);
  expect(of([done('table', 'alex')])).toEqual([true, false, false]);
  // "cat" is for anyone: the child who did it has no star of today for it.
  expect(of([done('cat', 'alex')])).toEqual([false, false, false]);
  expect(of([offRecord('alex', today)])).toEqual([]);
  expect(of([], 'sam')).toEqual([false]);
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

// 2026-12-28 is a Monday.
const kid: Person = { ...person('kid'), kind: 'child' };
const family: Person[] = [...people.map((p) => ({ ...p, kind: 'adult' as const })), kid];
const sunday = '2027-01-03';
const facts = (more: Partial<BonusFacts>, records: ChoreRecord[] = []): BonusFacts => ({
  chores: [], people: family, log: new Map(records.map((r) => [r.id, r])), settings: readStars({ children: { kid: { allDone: 3, weekBonus: 5 }, sam: { allDone: 2 } } }),
  hasSchool: () => true, isChoreDay: () => true, today, paused: [], ...more,
});
const mark = (c: ReturnType<typeof chore>, who: string, day: string, doneOn = day, state: ChoreRecord['state'] = 'done'): ChoreRecord =>
  ({ ...offRecord(who, day), id: recordId(c, who, day), choreId: c.id, by: [who], doneOn, state });
const ids = (list: ChoreRecord[]) => list.map((r) => `${r.id}:${r.stars}`);

test('a child gets one bonus when all chores of the chore time are done, and loses it when one is open again', () => {
  const dishes = chore('dishes', { when: 'time', days: [], people: ['kid', 'sam'] });
  const room = chore('room', { when: 'time', days: [], people: ['kid'] });
  const chores = [dishes, room];
  expect(bonusChanges(facts({ chores }, [mark(dishes, 'kid', today)]))).toEqual({ save: [], remove: [] });
  const all = [mark(dishes, 'kid', today), mark(room, 'kid', today), mark(dishes, 'sam', today)];
  // The adult has all chores done too, and a number by mistake: no stars.
  const { save } = bonusChanges(facts({ chores }, all));
  expect(ids(save)).toEqual([`allDone_kid_${today}:3`]);
  expect(save[0]).toMatchObject({ person: 'kid', by: ['kid'], state: 'bonus', doneOn: today });
  // A second device that sees the bonus gives none, and a new number changes nothing that was earned.
  const given = [...all, save[0]!];
  expect(bonusChanges(facts({ chores, settings: readStars({ children: { kid: { allDone: 9 } } }) }, given))).toEqual({ save: [], remove: [] });
  // One chore is opened again, or a new one is added.
  expect(ids(bonusChanges(facts({ chores }, given.slice(1))).remove)).toEqual([`allDone_kid_${today}:3`]);
  expect(bonusChanges(facts({ chores: [...chores, chore('car', { when: 'once', date: today, people: ['kid'] })] }, given)).remove).toHaveLength(1);
  // A skipped chore is not open.
  expect(bonusChanges(facts({ chores }, [mark(dishes, 'kid', today), mark(room, 'kid', today, today, 'skipped')])).save).toHaveLength(1);
  // No bonus: not a chore day, stars paused, the child skips the day, or the number is 0.
  expect(bonusChanges(facts({ chores, isChoreDay: () => false }, all)).save).toEqual([]);
  expect(bonusChanges(facts({ chores, paused: ['kid'] }, all)).save).toEqual([]);
  expect(bonusChanges(facts({ chores }, [...all, offRecord('kid', today)])).save).toEqual([]);
  expect(bonusChanges(facts({ chores, settings: readStars(undefined) }, all)).save).toEqual([]);
  // The bonus of an earlier day stays.
  expect(bonusChanges(facts({ chores, today: '2026-12-29', isChoreDay: () => false }, given)).remove).toEqual([]);
});

test('a child gets the bonus of the week when all daily tasks from Monday to Sunday are done in that week', () => {
  const read = chore('read', { people: ['kid'], from: today });
  const piano = chore('piano', { when: 'week', days: [], people: ['kid'], from: today });
  const days = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', sunday];
  const chores = [read, piano, chore('dishes', { when: 'time', days: [], people: ['kid'] })];
  const week = [...days.map((day) => mark(read, 'kid', day)), mark(piano, 'kid', today, '2026-12-30')];
  const at = (records: ChoreRecord[], more: Partial<BonusFacts> = {}) => bonusChanges(facts({ chores, today: sunday, isChoreDay: () => false, ...more }, records));
  expect(ids(at(week).save)).toEqual([`weekBonus_kid_${today}:5`]);
  // Not yet on Saturday, and not with one day open.
  expect(at(week.slice(0, 6).concat(week[7]!), { today: '2027-01-02' }).save).toEqual([]);
  expect(at(week.filter((r) => r.due !== '2026-12-30' || r.choreId !== 'read')).save).toEqual([]);
  expect(at(week.slice(0, 7)).save).toEqual([]);
  // A mark one day late counts. A mark after the week does not.
  const late = (doneOn: string) => week.map((r) => (r.id === recordId(read, 'kid', '2026-12-30') ? { ...r, doneOn } : r));
  expect(at(late('2026-12-31')).save).toHaveLength(1);
  expect(at(late('2027-01-04')).save).toEqual([]);
  // A skipped task and a skipped day are not open.
  const skipped = week.map((r) => (r.id === recordId(read, 'kid', '2026-12-30') ? { ...r, state: 'skipped' as const } : r));
  expect(at(skipped).save).toHaveLength(1);
  expect(at([...week.filter((r) => r.due !== '2026-12-31' || r.choreId !== 'read'), offRecord('kid', '2026-12-31')]).save).toHaveLength(1);
  // No daily task, no bonus. A check that is opened again takes the bonus away.
  expect(at([], { chores: chores.slice(2) }).save).toEqual([]);
  const given = [...week, at(week).save[0]!];
  expect(at(given)).toEqual({ save: [], remove: [] });
  expect(ids(at(given.slice(1)).remove)).toEqual([`weekBonus_kid_${today}:5`]);
});

test('the bonus numbers are whole numbers from 0 to 10', () => {
  expect(readStars({ children: { a: { allDone: 3.5, weekBonus: 40 }, b: null, c: { allDone: -1 } } }).children)
    .toEqual({ a: { allDone: 0, weekBonus: 10 }, b: { allDone: 0, weekBonus: 0 }, c: { allDone: 0, weekBonus: 0 } });
  expect(readStars('x')).toEqual({ children: {}, spendFrom: 'child', start: null, saving: {} });
  expect(readStars({ spendFrom: 'household', start: '2026-12-28' })).toMatchObject({ spendFrom: 'household', start: '2026-12-28' });
  expect(readStars({ spendFrom: 'all' }).spendFrom).toBe('child');
});

const weekOf = (person: string, week: string, stars: number): BookEntry => ({ id: `week_${person}_${week}`, kind: 'week', person, week, stars });
const spent = (id: string, stars: number, from: string, parts: Record<string, number>): BookEntry => ({ id, kind: 'spent', stars, text: 'Ice cream', day: today, from, parts, at: 1 });

test('the balance is all finished weeks less the rewards, and a family reward takes in proportion', () => {
  const book = [weekOf('a', '2026-12-14', 40), weekOf('a', '2026-12-21', 20), weekOf('b', '2026-12-21', 30)];
  expect([balanceOf(book, 'a'), balanceOf(book, 'b'), householdBalance(book, ['a', 'b'])]).toEqual([60, 30, 90]);
  // 30 from 60 and 30: 20 and 10. Then each child has 40 and 20, with both settings.
  const parts = partsOf(30, { a: 60, b: 30 })!;
  expect(parts).toEqual({ a: 20, b: 10 });
  const after = [...book, spent('r1', 30, 'household', parts)];
  expect([balanceOf(after, 'a'), balanceOf(after, 'b'), householdBalance(after, ['a', 'b'])]).toEqual([40, 20, 60]);
  // A reward of one child.
  expect(balanceOf([...after, spent('r2', 15, 'b', { b: 15 })], 'b')).toBe(5);
  // The parts are whole stars, they add up, and nobody pays more than they have.
  expect(partsOf(10, { a: 1, b: 1, c: 100 })).toEqual({ c: 10 });
  expect(partsOf(5, { a: 3, b: 3 })).toEqual({ a: 3, b: 2 });
  expect(partsOf(6, { a: 3, b: 3, c: 0 })).toEqual({ a: 3, b: 3 });
  for (const [stars, balances] of [[7, { a: 5, b: 9, c: 2 }], [16, { a: 5, b: 9, c: 2 }], [1, { a: 1, b: 1, c: 1 }]] as const) {
    const made = partsOf(stars, balances)!;
    expect(Object.values(made).reduce((sum, n) => sum + n, 0)).toBe(stars);
    Object.entries(made).forEach(([id, n]) => expect(n).toBeLessThanOrEqual(balances[id as 'a']));
  }
  // Not more than there is, and not nothing.
  expect([partsOf(91, { a: 60, b: 30 }), partsOf(0, { a: 60 }), partsOf(1, {})]).toEqual([null, null, null]);
  // Two rewards at the same moment: the balance is not below zero.
  expect(balanceOf([weekOf('a', today, 5), spent('x', 5, 'a', { a: 5 }), spent('y', 5, 'a', { a: 5 })], 'a')).toBe(0);
});

test('a finished week gets one total for each child, and a correction changes it', () => {
  // Today is Monday 2026-12-28, so the last finished week starts on 2026-12-21.
  expect(weeksToClose('2026-12-14', today)).toEqual(['2026-12-14', '2026-12-21']);
  expect(weeksToClose(today, today)).toEqual([]);
  expect(weeksToClose(null, today)).toEqual([]);
  const star = (id: string, who: string, day: string, stars: number): ChoreRecord => ({ ...offRecord(who, day), id, by: [who], state: 'done', stars });
  const records = [star('1', 'kid', '2026-12-22', 2), star('2', 'kid', '2026-12-27', 3), star('3', 'kid', today, 9), star('4', 'alex', '2026-12-21', 1)];
  const totals = totalsFor(records, [], ['kid', 'alex', 'sam'], '2026-12-21');
  expect(totals).toEqual([weekOf('kid', '2026-12-21', 5), weekOf('alex', '2026-12-21', 1), weekOf('sam', '2026-12-21', 0)]);
  // A second device writes nothing. A check that a parent removed changes one total.
  expect(totalsFor(records, totals, ['kid', 'alex', 'sam'], '2026-12-21')).toEqual([]);
  expect(totalsFor(records.slice(1), totals, ['kid', 'alex', 'sam'], '2026-12-21')).toEqual([weekOf('kid', '2026-12-21', 3)]);
  expect([isMissing(totals, ['kid', 'alex'], '2026-12-21'), isMissing(totals, ['kid', 'new'], '2026-12-21'), isMissing(totals, ['kid'], '2026-12-14')]).toEqual([false, true, true]);
});

test('a card says how far the reward is, and only saved stars make it ready', () => {
  const prizes: Prize[] = [{ id: 'ice', text: 'Ice cream', stars: 10, createdAt: 1, removed: false }, { id: 'movie', text: 'Movie night', stars: 25, createdAt: 2, removed: false }, { id: 'old', text: 'Old', stars: 5, createdAt: 3, removed: true }];
  const settings = readStars({ saving: { a: 'movie', b: 'ice', c: 'old', d: 'gone', e: '', f: 7 } });
  expect(settings.saving).toEqual({ a: 'movie', b: 'ice', c: 'old', d: 'gone' });
  const a = savingOf(settings, prizes, 'a', 18, 6)!;
  expect([savingText(a), a.ready, barOf(a)]).toEqual(['18 of 25 saved · Movie night', false, { solid: 72, light: 24 }]);
  // The stars of this week are not saved yet: 9 and 6 are more than 10, and it is not ready.
  expect(savingOf(settings, prizes, 'b', 9, 6)).toMatchObject({ ready: false });
  expect(barOf(savingOf(settings, prizes, 'b', 9, 6)!)).toEqual({ solid: 90, light: 10 });
  const b = savingOf(settings, prizes, 'b', 12, 0)!;
  expect([savingText(b), b.ready, barOf(b)]).toEqual(['Ready: Ice cream', true, { solid: 100, light: 0 }]);
  // A removed reward, one that is gone, no pick, and lists that are not loaded yet: no bar.
  for (const who of ['c', 'd', 'e', 'nobody']) expect(savingOf(settings, prizes, who, 50, 0)).toBeNull();
  expect(savingOf(undefined, prizes, 'a', 50, 0)).toBeNull();
  expect(savingOf(settings, undefined, 'a', 50, 0)).toBeNull();
  expect(prizesOf(prizes).map((p) => p.id)).toEqual(['ice', 'movie']);
  // The words of a medal: what is left counts from the saved stars only.
  expect([medalText(a, 18), medalText(b, 12), medalText(null, 140), medalText(null, null)]).toEqual(['7 to go', 'Ready', '140 saved', null]);
});
