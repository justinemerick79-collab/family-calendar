import type { Person } from './lists';

/** The fewest letters, three at most, that no other person in the family has. */
export function badgeText(person: Person, people: Person[]): string {
  const start = (p: Person, n: number) => [...p.name].slice(0, n).join('').toLowerCase();
  const others = people.filter((p) => p.id !== person.id && !p.removed);
  const n = [1, 2, 3].find((size) => !others.some((p) => start(p, size) === start(person, size))) ?? 3;
  const text = [...person.name].slice(0, n).join('');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
