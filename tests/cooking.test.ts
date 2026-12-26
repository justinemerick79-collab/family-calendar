import { expect, test } from 'vitest';
import { nextOpen } from '../src/cooking';
import { ingredientFinder } from '../src/ingredients';

/** The words that are bold, with a line between them. */
const bold = (step: string, ...names: string[]) => {
  const parts = ingredientFinder(names.map((name) => ({ name })))(step);
  expect(parts.map((p) => p.text).join('')).toBe(step);
  return parts.filter((p) => p.bold).map((p) => p.text).join('|');
};

test('an ingredient is found without its amount', () => {
  expect(bold('Pour in ½ cup tomato sauce. Simmer until the sauce is thick.', 'tomato sauce')).toBe('tomato sauce');
  expect(bold('Add 1 pound ground beef and the chopped onion.', 'ground beef', 'onion')).toBe('ground beef|onion');
  expect(bold('Stir in 2 minced garlic cloves and 1 tablespoon chili powder.', 'garlic cloves', 'chili powder')).toBe('garlic cloves|chili powder');
});

test('one or many, capital letters and hyphens make no difference', () => {
  expect(bold('Tomatoes first, then berries.', 'tomato', 'berry')).toBe('Tomatoes|berries');
  expect(bold('Serve on long-grain rice with a bay leaf.', 'long-grain rice', 'bay leaves')).toBe('long-grain rice|bay leaf');
  expect(bold('Slice the jalapeño.', 'jalapeños')).toBe('jalapeño');
});

test('words that only describe a food are not bold alone', () => {
  expect(bold('Brown the meat in a large pan until dry.', 'brown sugar', 'large eggs', 'dry white wine')).toBe('');
  expect(bold('Add the sugar.', 'brown sugar')).toBe('sugar');
  expect(bold('Add hot sauce. Heat until hot.', 'hot sauce')).toBe('hot sauce');
  expect(bold('Bake at 180 °C. Add the flour.', '1 c. flour')).toBe('flour');
  expect(bold('You can cut the cake.', '1 can beans, cut in half')).toBe('');
});

test('a step with no ingredient, and a recipe with none, stay as they are', () => {
  expect(bold('Heat the oven to 425°F.', 'chicken')).toBe('');
  expect(bold('Heat the oven.')).toBe('');
  expect(bold('')).toBe('');
});

test('the next open step skips the finished ones', () => {
  expect(nextOpen([0], 0, 4)).toBe(1);
  expect(nextOpen([0, 1, 2], 0, 4)).toBe(3);
  expect(nextOpen([3], 3, 4)).toBeUndefined();
});
