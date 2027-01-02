import type { CSSProperties } from 'react';
import type { RecipeGroup } from '../functions/src/types';

/** `own` is for words of a person that are not a recipe: it has no color. */
export type Food = RecipeGroup | 'own';

// Our own drawings, one for each group of recipes. The color of a group is `--food-{group}` in the styles.
const FORK = 'M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17 21v-9c-2-2-2-7 0-9z';
const DRAWINGS: Record<Food, string> = {
  breakfast: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  mains: 'M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM3 10h18M10 6h4',
  sides: 'M5 19c0-8 5-13 14-14 0 9-5 14-13 14zM5 19l8-8',
  soups: 'M3 11h18a9 9 0 0 1-18 0zM9 4v3M12 3v4M15 4v3',
  baking: 'M6 11a6 6 0 0 1 12 0zM7 11l1.5 9h7L17 11M12 3v2',
  snacks: 'M7 4h10l-1.5 16h-7zM7.6 10h8.8',
  other: FORK,
  own: FORK,
};

/** The color mark of a recipe group (owner, 2027-01-01). These colors have no other meaning in the app. */
export function FoodMark({ food }: { food: Food }) {
  return (
    <span className="food-mark" style={food === 'own' ? undefined : { '--food': `var(--food-${food})` } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={DRAWINGS[food]} /></svg>
    </span>
  );
}
