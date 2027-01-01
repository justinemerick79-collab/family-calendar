import { expect, test } from 'vitest';
import { offRecord, readChore, recordId, type Chore, type ChoreRecord, type StoredChore } from '../src/chores';
import type { Person } from '../src/lists';
import { correction, dayText, resultText, weekReport } from '../src/report';
import { weekTotal } from '../src/stars';

// The week of Monday 2027-01-11, with chore times on Wednesday and Sunday.
const [mon, wed, thu, sun, nextMon] = ['2027-01-11', '2027-01-13', '2027-01-14', '2027-01-17', '2027-01-18'];
const choreDays = [sun, wed];
const person = (id: string, kind: Person['kind'], createdAt: number): Person => ({ id, name: id, color: 1, removed: false, kind, createdAt });
const people = [person('dad', 'adult', 1), person('kim', 'child', 3), person('alex', 'child', 2)];
const chore = (id: string, more: Partial<StoredChore> = {}) =>
  readChore({ id, text: id, createdAt: 1, when: 'time', days: [], from: '2026-12-01', part: 'any', people: ['alex'], stars: 2, ...more }, people);
const three = [chore('dishes'), chore('room'), chore('vacuum')];
const done = (c: Chore, child: string, day: string, more: Partial<ChoreRecord> = {}): ChoreRecord =>
  ({ id: recordId(c, child, day), choreId: c.id, person: child, by: [child], due: day, doneOn: day, state: 'done', stars: c.stars, text: c.text, at: 1, ...more });
const logOf = (...records: ChoreRecord[]) => new Map(records.map((r) => [r.id, r]));
const of = (chores: Chore[], log: Map<string, ChoreRecord>, today: string, child = 'alex') =>
  weekReport(chores, people, log, choreDays, today).find((r) => r.child.id === child)!;
const texts = (chores: Chore[], log: Map<string, ChoreRecord>, today: string, child = 'alex') => {
  const report = of(chores, log, today, child);
  return [resultText(report), ...report.days.map((d) => dayText(d, today))];
};

test('the report has the children only, the oldest entry first, and the chore days in order', () => {
  const report = weekReport(three, people, logOf(), choreDays, nextMon);
  expect(report.map((r) => r.child.id)).toEqual(['alex', 'kim']);
  expect(report[0]!.days.map((d) => d.day)).toEqual([wed, sun]);
});

test('all chores marked on both chore days is "All chores done"', () => {
  const log = logOf(...three.flatMap((c) => [done(c, 'alex', wed), done(c, 'alex', sun)]));
  expect(texts(three, log, nextMon)).toEqual(['All chores done', '3 of 3', '3 of 3']);
});

test('a chore that was not marked on its chore day is missed, with its name', () => {
  const log = logOf(...three.map((c) => done(c, 'alex', wed)), done(three[0]!, 'alex', sun), done(three[1]!, 'alex', sun));
  expect(texts(three, log, nextMon)).toEqual(['1 chore missed', '3 of 3', '2 of 3']);
  expect(of(three, log, nextMon).days[1]!.lines.filter((l) => l.state === 'missed').map((l) => l.chore.text)).toEqual(['vacuum']);
  expect(texts(three, logOf(), nextMon)[0]).toBe('6 chores missed');
});

test('a chore day to come is "not yet" and is never missed', () => {
  const log = logOf(...three.map((c) => done(c, 'alex', wed)));
  expect(texts(three, log, thu)).toEqual(['All chores done so far', '3 of 3', 'not yet']);
  expect(texts(three, logOf(), mon)).toEqual(['No chore day yet', 'not yet', 'not yet']);
});

test('the chores of today are open until midnight, and missed the day after', () => {
  const log = logOf(done(three[0]!, 'alex', wed));
  expect(texts(three, log, wed)).toEqual(['2 chores left today', '1 of 3 so far', 'not yet']);
  expect(texts(three, log, thu)).toEqual(['2 chores missed', '1 of 3', 'not yet']);
  expect(texts(three, logOf(...three.map((c) => done(c, 'alex', wed))), wed)).toEqual(['All chores done so far', '3 of 3', 'not yet']);
});

test('a skipped chore and a skipped day do not count against the child', () => {
  const skipped = done(three[2]!, 'alex', wed, { state: 'skipped', stars: 0 });
  const log = logOf(done(three[0]!, 'alex', wed), done(three[1]!, 'alex', wed), skipped, offRecord('alex', sun));
  expect(texts(three, log, nextMon)).toEqual(['All chores done', '2 of 2', 'skipped']);
  expect(of(three, log, nextMon).days[0]!.lines.map((l) => l.state)).toEqual(['done', 'done', 'skipped']);
});

test('a chore that was made after a chore day is not in that day', () => {
  const late = [chore('dishes'), chore('new', { from: thu })];
  const report = of(late, logOf(), nextMon);
  expect(report.days.map((d) => d.lines.map((l) => l.chore.id))).toEqual([['dishes'], ['dishes', 'new']]);
  expect(texts([chore('new', { from: thu })], logOf(), thu)).toEqual(['No chore day yet', 'no chores', 'not yet']);
});

test('a one-time task counts on its date, only if that is a chore day and it was marked on that day', () => {
  const onTime = chore('gift', { when: 'once', date: wed, finishedBy: { alex: wed } });
  const late = chore('shoes', { when: 'once', date: wed, finishedBy: { alex: thu } });
  const other = chore('other', { when: 'once', date: thu });
  expect(of([onTime, late, other], logOf(), nextMon).days.map((d) => d.lines.map((l) => [l.chore.id, l.state]))).toEqual([[['gift', 'done'], ['shoes', 'missed']], []]);
});

test('daily tasks, chores for "Anyone", adults and other children are not in the report of a child', () => {
  const list = [chore('daily', { when: 'days', days: [0, 1, 2, 3, 4, 5, 6] }), chore('any', { people: [] }), chore('dads', { people: ['dad'] }), chore('kims', { people: ['kim'] })];
  expect(texts(list, logOf(), nextMon)).toEqual(['No chores this week', 'no chores', 'no chores']);
  expect(texts(list, logOf(), nextMon, 'kim')[0]).toBe('2 chores missed');
});

test('a chore of two children has a mark for each of them', () => {
  const both = [chore('dishes', { people: ['alex', 'kim'] })];
  const log = logOf(done(both[0]!, 'alex', wed));
  expect(texts(both, log, thu)[1]).toBe('1 of 1');
  expect(texts(both, log, thu, 'kim')[1]).toBe('0 of 1');
});

test('a week with no chore time has no days', () => {
  const report = weekReport(three, people, logOf(), [], nextMon)[0]!;
  expect(report.days).toEqual([]);
  expect(resultText(report)).toBe('No chores this week');
});

test('a correction counts for the day, with the stars of the chore in the week of that day', () => {
  const record = correction(three[2]!, 'alex', sun);
  expect(record).toMatchObject({ id: recordId(three[2]!, 'alex', sun), doneOn: sun, due: sun, state: 'done', stars: 2, corrected: true, by: ['alex'] });
  const log = logOf(...three.map((c) => done(c, 'alex', wed)), done(three[0]!, 'alex', sun), done(three[1]!, 'alex', sun), record);
  expect(texts(three, log, nextMon)).toEqual(['All chores done', '3 of 3', '3 of 3']);
  expect(of(three, log, nextMon).days[1]!.lines.map((l) => l.state)).toEqual(['done', 'done', 'corrected']);
  // Marked on Monday, and the stars are in the week before.
  expect(weekTotal([record], 'alex', mon)).toBe(2);
  expect(weekTotal([record], 'alex', nextMon)).toBe(0);
});

test('a one-time task that is corrected is finished on its date', () => {
  const shoes = chore('shoes', { when: 'once', date: wed });
  const record = correction(shoes, 'alex', wed);
  expect(record).toMatchObject({ id: 'shoes_alex_once', doneOn: wed, corrected: true });
  const finished = chore('shoes', { when: 'once', date: wed, finishedBy: { alex: wed } });
  expect(of([finished], logOf(record), thu).days[0]!.lines[0]!.state).toBe('corrected');
});
