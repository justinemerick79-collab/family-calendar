import { expect, test } from 'vitest';
import type { Meal } from '../src/dinners';
import { fromLines, grouped, groupOf, inBank, search } from '../src/recipes';

const meal = (id: string, name: string, more: Partial<Meal> = {}): Meal => ({ id, name, link: '', removed: false, createdAt: 1, ...more });

test('the bank has only real recipes: a link, a recipe or a reading that waits', () => {
  const meals = [meal('1', 'Tacos', { link: 'https://example.com/tacos' }), meal('2', 'Pizza take out'), meal('3', 'Soup'), meal('4', 'Bread')];
  expect(inBank(meals, (id) => id === '3').map((m) => m.name)).toEqual(['Tacos', 'Soup']);
});

test('recipes are in groups in the order of the screen, A to Z, and one with no group is Other', () => {
  const meals = [meal('1', 'Tacos', { group: 'mains' }), meal('2', 'Waffles', { group: 'breakfast' }), meal('3', 'Old stew'), meal('4', 'Chili', { group: 'mains' })];
  expect(groupOf(meals[2]!)).toBe('other');
  expect(grouped(meals).map((g) => [g.name, g.meals.map((m) => m.name)])).toEqual([['Breakfast', ['Waffles']], ['Mains', ['Chili', 'Tacos']], ['Other', ['Old stew']]]);
});

test('the search reads the names and the ingredients', () => {
  const meals = [meal('1', 'Chicken fried rice'), meal('2', 'Pho'), meal('3', 'Pancakes')];
  const ingredients = (id: string) => (id === '2' ? ['2 chicken breasts', 'rice noodles'] : []);
  expect(search(meals, ingredients, ' CHICK ').map((m) => m.name)).toEqual(['Chicken fried rice', 'Pho']);
  expect(search(meals, ingredients, '')).toHaveLength(3);
  expect(search(meals, ingredients, 'zzz')).toEqual([]);
});

test('a recipe by hand has one ingredient or step for each line, without list marks', () => {
  const recipe = fromLines(' 4 ', '- 2 eggs\n\n* 1 cup flour\n• milk', '1. Mix.\n2) Fry 2 minutes.\n Serve. ');
  expect(recipe.servings).toBe('4');
  expect(recipe.ingredients.map((i) => i.line)).toEqual(['2 eggs', '1 cup flour', 'milk']);
  expect(recipe.steps).toEqual([{ text: 'Mix.', minutes: null }, { text: 'Fry 2 minutes.', minutes: null }, { text: 'Serve.', minutes: null }]);
  // An amount at the start of a line is not a list number.
  expect(fromLines('', '2 eggs\n1.5 cups milk', 'Mix.').ingredients.map((i) => i.line)).toEqual(['2 eggs', '1.5 cups milk']);
});
