import type { Person } from './lists';

/** The shade in styles.css for each color of a person (`Person.color`, 1 to 8): Red, Orange, Green, Teal, Blue, Indigo, Purple, Pink. */
export const TINTS = ['11', '6', '10', '2', '7', '1', '3', '4'];
/** For an event with nobody chosen, which is for the whole family. */
export const FAMILY_TINT = 'none';

/**
 * The color of an event says whose it is (owner, 2026-12-30). `fill` is one tint, or one band for each person with slanted edges.
 * `dot` is for a small shape, which has no room for bands: the first person.
 */
export function eventColor(ids: string[] | undefined, people: Person[]) {
  // The order of the badges. Two people with one color make one band.
  const theirs = people.filter((p) => ids?.includes(p.id)).sort((a, b) => a.createdAt - b.createdAt).map((p) => TINTS[p.color - 1] ?? FAMILY_TINT);
  const tints = [...new Set(theirs)];
  const [first = FAMILY_TINT] = tints;
  const share = 100 / tints.length;
  const part = (n: number) => `${Math.round(n * share * 100) / 100}%`;
  return {
    fill: tints.length < 2 ? `var(--cat-${first})` : `linear-gradient(115deg, ${tints.map((t, i) => `var(--cat-${t}) ${part(i)} ${part(i + 1)}`).join(', ')})`,
    dot: `var(--cat-${first}-dot)`,
  };
}
