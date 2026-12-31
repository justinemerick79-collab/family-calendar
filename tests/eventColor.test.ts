import { expect, test } from 'vitest';
import { eventColor } from '../src/eventColor';
import type { Person } from '../src/lists';

const person = (id: string, color: number, createdAt: number, removed = false): Person => ({ id, name: id, kind: 'child', color, removed, createdAt });
// Red, green and blue, and a person who left.
const people = [person('c', 5, 3), person('a', 1, 1), person('b', 3, 2), person('gone', 8, 4, true)];

test('an event for nobody chosen has the color of the family', () => {
  expect(eventColor(undefined, people)).toEqual({ fill: 'var(--cat-none)', dot: 'var(--cat-none-dot)' });
  expect(eventColor([], people).fill).toBe('var(--cat-none)');
  expect(eventColor(['not a person'], people).fill).toBe('var(--cat-none)');
});

test('an event for one person has the tint of that person, also after the person is removed', () => {
  expect(eventColor(['b'], people)).toEqual({ fill: 'var(--cat-10)', dot: 'var(--cat-10-dot)' });
  expect(eventColor(['gone'], people).fill).toBe('var(--cat-4)');
});

test('an event for several people has one band for each, in the order of the badges', () => {
  expect(eventColor(['c', 'a'], people)).toEqual({ fill: 'linear-gradient(115deg, var(--cat-11) 0% 50%, var(--cat-7) 50% 100%)', dot: 'var(--cat-11-dot)' });
  expect(eventColor(['a', 'b', 'c'], people).fill).toBe('linear-gradient(115deg, var(--cat-11) 0% 33.33%, var(--cat-10) 33.33% 66.67%, var(--cat-7) 66.67% 100%)');
});

test('two people with one color make one band', () => {
  const twins = [person('x', 2, 1), person('y', 2, 2), person('z', 6, 3)];
  expect(eventColor(['x', 'y'], twins).fill).toBe('var(--cat-6)');
  expect(eventColor(['x', 'y', 'z'], twins).fill).toBe('linear-gradient(115deg, var(--cat-6) 0% 50%, var(--cat-1) 50% 100%)');
});

test('a color that is not known is the color of the family', () => {
  expect(eventColor(['odd'], [person('odd', 12, 1)]).fill).toBe('var(--cat-none)');
});
