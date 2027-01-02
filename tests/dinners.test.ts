import { expect, test } from 'vitest';
import { byDay, dinnerName, freeKind, idOf, kindOf, lately, linkIn, nameFromLink, readLink, recentNames, toDinner, type Dinner, type Meal } from '../src/dinners';

const meal = (id: string, name: string, removed = false): Meal => ({ id, name, link: '', removed, createdAt: 1 });
const dinner = (day: string, mealId: string, name: string): Dinner => ({ id: day, day, mealId, name });
const tue = '2027-01-12';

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

test('a link is found in what a person pastes, and a name is not a link', () => {
  expect(linkIn(' https://example.com/pho ')).toEqual({ link: 'https://example.com/pho', rest: '' });
  expect(linkIn('Best Pho https://example.com/pho')).toEqual({ link: 'https://example.com/pho', rest: 'Best Pho' });
  expect(linkIn('example.com/pho')).toEqual({ link: 'https://example.com/pho', rest: '' });
  for (const name of ['Pho', 'Mac & cheese', 'Dr. Pepper ribs', 'Soup/salad', 'javascript:alert(1)']) expect(linkIn(name)).toBeNull();
});

test('a link gives a name that no other meal has', () => {
  expect(nameFromLink('https://www.example.com/recipes/12345/chicken-pho-recipe/', [])).toBe('Chicken pho');
  expect(nameFromLink('https://example.com/2024/05/beef_stew.html?x=1', [])).toBe('Beef stew');
  expect(nameFromLink('https://www.example.com/?p=7', [])).toBe('Example.com');
  expect(nameFromLink('https://www.example.com/pho', ['pho'])).toBe('Pho (example.com)');
  expect(nameFromLink('https://www.example.com/pho', ['pho', 'Pho (example.com)'])).toBe('Pho (example.com 2)');
  expect(nameFromLink('https://example.com/leftovers', [])).toBe('Leftovers (example.com)');
  expect(nameFromLink(`https://example.com/${'a'.repeat(200)}`, ['a'.repeat(60)]).length).toBeLessThanOrEqual(60);
});

test('a day has one meal of each kind, in the order of the day, and a dinner is saved as before', () => {
  expect(toDinner(tue, 'dinner', 'm1', 'Tacos')).toEqual({ id: tue, day: tue, mealId: 'm1', name: 'Tacos' });
  expect(toDinner(tue, 'lunch', '', 'Soup')).toEqual({ id: `${tue}_lunch`, day: tue, kind: 'lunch', mealId: '', name: 'Soup' });
  expect(idOf(tue, 'other')).toBe(`${tue}_other`);
  // A dinner from before the kinds has none.
  expect(kindOf(dinner(tue, '', 'Leftovers'))).toBe('dinner');
  const days = byDay([toDinner(tue, 'other', '', 'Popcorn'), dinner(tue, 'm1', 'Tacos'), toDinner(tue, 'breakfast', '', 'Oatmeal'), dinner('2027-01-13', '', 'Eating out')]);
  expect(days.get(tue)!.map((d) => d.name)).toEqual(['Oatmeal', 'Tacos', 'Popcorn']);
  expect(days.get('2027-01-13')).toHaveLength(1);
});

test('a new meal starts as dinner, then as the next kind that the day does not have', () => {
  expect(freeKind([])).toBe('dinner');
  expect(freeKind([dinner(tue, '', 'Leftovers')])).toBe('breakfast');
  expect(freeKind([dinner(tue, '', 'Leftovers'), toDinner(tue, 'breakfast', '', 'Eggs')])).toBe('lunch');
  expect(freeKind((['breakfast', 'lunch', 'dinner', 'other'] as const).map((k) => toDinner(tue, k, '', 'x')))).toBeNull();
});

test('the last words of their own are choices: newest first, one time each, and no recipe or fixed choice', () => {
  const planned = [dinner('2027-01-10', '', 'Pizza take out'), dinner('2027-01-12', '', 'pizza take out'), dinner('2027-01-11', 'm1', 'Tacos'), dinner('2027-01-09', '', 'Leftovers'), toDinner('2027-01-12', 'lunch', '', 'Sandwiches')];
  expect(recentNames(planned)).toEqual(['pizza take out', 'Sandwiches']);
  expect(recentNames(Array.from({ length: 12 }, (_, n) => dinner(`2027-01-${10 + n}`, '', `Meal ${n}`)))).toHaveLength(8);
});

test('"Lately" has the last different meals, the newest day first, and the fixed choices fill free places', () => {
  const meals = [meal('m1', 'Tacos'), meal('m2', 'Old stew', true), meal('m3', 'Soup')];
  const planned = [dinner('2027-01-10', 'm1', 'Tacos'), dinner('2027-01-12', '', 'Pizza take out'), dinner('2027-01-11', 'm2', 'Old stew'), dinner('2027-01-13', 'm1', 'Old name of tacos'), dinner('2027-01-09', '', 'pizza take out')];
  // A recipe has its name of today, is there one time, and a removed recipe is no choice.
  expect(lately(planned, meals)).toEqual([{ name: 'Tacos', mealId: 'm1' }, { name: 'Pizza take out' }, { name: 'Leftovers' }, { name: 'Eating out' }]);
  expect(lately([], meals)).toEqual([{ name: 'Leftovers' }, { name: 'Eating out' }]);
  // Never more than 6: with hundreds of recipes the form has a search, not a list.
  const many = Array.from({ length: 12 }, (_, n) => dinner(`2027-01-${10 + n}`, '', `Meal ${n}`));
  expect(lately(many, meals).map((c) => c.name)).toEqual(['Meal 11', 'Meal 10', 'Meal 9', 'Meal 8', 'Meal 7', 'Meal 6']);
  expect(lately([dinner('2027-01-10', '', 'leftovers')], meals)).toEqual([{ name: 'leftovers' }, { name: 'Eating out' }]);
});
