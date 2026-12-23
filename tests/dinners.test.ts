import { expect, test } from 'vitest';
import { dinnerName, matching, moved, readLink, type Dinner, type Meal } from '../src/dinners';

const meal = (id: string, name: string, removed = false): Meal => ({ id, name, link: '', removed, createdAt: 1 });
const dinner = (day: string, mealId: string, name: string): Dinner => ({ id: day, day, mealId, name });
const plan = (...dinners: Dinner[]) => new Map(dinners.map((d) => [d.day, d]));
const [tue, fri] = ['2027-01-12', '2027-01-15'];

test('a dinner moves to an empty day', () => {
  expect(moved(plan(dinner(tue, 'a', 'Tacos')), tue, fri)).toEqual({ save: [dinner(fri, 'a', 'Tacos')], remove: [tue] });
});

test('a dinner changes places with the one on the new day', () => {
  const change = moved(plan(dinner(tue, 'a', 'Tacos'), dinner(fri, 'b', 'Pizza')), tue, fri);
  expect(change).toEqual({ save: [dinner(fri, 'a', 'Tacos'), dinner(tue, 'b', 'Pizza')], remove: [] });
});

test('a move to the same day, or of nothing, changes nothing', () => {
  for (const [from, to] of [[tue, tue], [fri, tue]] as const) expect(moved(plan(dinner(tue, 'a', 'Tacos')), from, to)).toEqual({ save: [], remove: [] });
});

test('typing shows the meals that match, without removed ones, A to Z', () => {
  const meals = [meal('1', 'Tacos'), meal('2', 'Fish tacos'), meal('3', 'Pizza'), meal('4', 'Old tacos', true)];
  expect(matching(meals, ' TACO').map((m) => m.name)).toEqual(['Fish tacos', 'Tacos']);
  expect(matching(meals, '')).toHaveLength(3);
});

test('a dinner has the new name of its meal, and keeps its own if there is no meal', () => {
  expect(dinnerName(dinner(tue, 'a', 'Tacos'), [meal('a', 'Fish tacos', true)])).toBe('Fish tacos');
  expect(dinnerName(dinner(tue, 'a', 'Tacos'), [])).toBe('Tacos');
});

test('only links to web pages are saved', () => {
  expect(readLink('')).toBe('');
  expect(readLink(' example.com/tacos ')).toBe('https://example.com/tacos');
  expect(readLink('http://example.com')).toBe('http://example.com');
  expect(readLink('example.com:8080/a')).toBe('https://example.com:8080/a');
  for (const bad of ['javascript:alert(1)', 'JavaScript://example.com/%0aalert(1)', 'data:text/html,x', 'file:///etc', 'tacos', 'two words.com']) expect(readLink(bad), bad).toBeNull();
});
