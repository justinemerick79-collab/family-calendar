import { RECIPE_GROUPS, type ReadRecipe, type RecipeGroup } from '../functions/src/types';
import { byName, type Meal } from './dinners';

/** The recipe bank (owner, 2027-01-01). A recipe is a `Meal` (name, link, group) and, when it is read or written, a `Recipe` with the same ID. */
export const groupOf = (meal: Meal): RecipeGroup => meal.group ?? 'other';
/** "Serves 4" for a number, and the words of the recipe for all else. */
export const servesText = (servings: string | null | undefined) => (servings && /^\d/.test(servings) ? `Serves ${servings.replace(/ servings?$/i, '')}` : servings || '');

export const groupName = (group: RecipeGroup) => RECIPE_GROUPS.find(([id]) => id === group)![1];
/** From this many recipes, the list has a search field. */
export const SEARCH_FROM = 12;

/** The bank has only real recipes: with ingredients and steps, with a reading that waits, or with a link.
 * A name with none of these was a meal of one day ("Pizza take out"). It is hidden, not deleted, so its planned meals keep their name. */
export const inBank = (meals: Meal[], has: (id: string) => boolean) => meals.filter((m) => m.link || has(m.id));

/** The recipes with these letters in the name or in an ingredient. */
export function search(meals: Meal[], ingredientsOf: (id: string) => string[], typed: string): Meal[] {
  const letters = typed.trim().toLowerCase();
  return letters ? meals.filter((m) => [m.name, ...ingredientsOf(m.id)].some((text) => text.toLowerCase().includes(letters))) : meals;
}

/** The groups that have a recipe, in the order of the screen, each from A to Z. */
export const grouped = (meals: Meal[]): { group: RecipeGroup; name: string; meals: Meal[] }[] =>
  RECIPE_GROUPS.map(([group, name]) => ({ group, name, meals: meals.filter((m) => groupOf(m) === group).sort(byName) })).filter((g) => g.meals.length);

const lines = (text: string) => text.split('\n').map((line) => line.replace(/^\s*(?:[-*•]\s*|\d+[.)]\s+)/, '').trim()).filter(Boolean);
/** A recipe that a person wrote: one ingredient or step for each line. A list mark or a number in front goes away. */
export const fromLines = (servings: string, ingredients: string, steps: string): ReadRecipe => ({
  servings: servings.trim(),
  link: '',
  ingredients: lines(ingredients).map((line) => ({ group: null, line, amount: null, name: line })),
  steps: lines(steps).map((text) => ({ text, minutes: null })),
});
