import { useState } from 'react';
import { READING_MS, type ReadRecipe, type RecipeDraft } from '../functions/src/types';
import type { Backend } from './backend';
import { toDay } from './dates';
import type { Meal } from './dinners';
import type { Recipe } from './lists';
import { useList } from './useList';

const NONE: never[] = [];

/** The recipes and the readings that wait for a check, live. Both have the ID of their meal. */
export function useRecipes(backend: Backend) {
  const { items: recipes = NONE as Recipe[], error, run } = useList(backend, 'recipes');
  const { items: drafts = NONE as RecipeDraft[], error: draftError } = useList(backend, 'recipeDrafts');
  const draftOf = (id: string) => drafts.find((d) => d.id === id);
  const recipeOf = (id: string) => recipes.find((r) => r.id === id);
  const stateOf = (id: string) => `${draftOf(id)?.startedAt} ${draftOf(id)?.state} ${recipeOf(id)?.checkedAt}`;
  // The last tap on this device. It counts only until the draft changes. No problem yet = still on its way to the function.
  const [asked, setAsked] = useState<{ id: string; before: string; problem?: string } | null>(null);
  const latest = asked && asked.before === stateOf(asked.id) ? asked : null;
  const isReading = (id: string, now: number) => (latest?.id === id ? !latest.problem : draftOf(id)?.state === 'reading' && now - draftOf(id)!.startedAt < READING_MS);
  const refusedOf = (id: string) => (latest?.id === id ? latest.problem : undefined);
  return {
    error: error || draftError,
    recipeOf,
    draftOf,
    isReading,
    /** Refused before the reading started, so there is no draft that says why. */
    refusedOf,
    /** What a person must know about the recipe of a meal in a list. Empty when there is nothing to wait for or to do. */
    statusOf(id: string) {
      if (isReading(id, Date.now())) return 'Reading the recipe';
      if (!refusedOf(id) && draftOf(id)?.state === 'ready') return 'Check the recipe';
      return refusedOf(id) || draftOf(id) ? 'Recipe not read' : '';
    },
    /** Costs money, so only a tap may call it. */
    read({ id, link }: Pick<Meal, 'id' | 'link'>, text?: string) {
      const tap = { id, before: stateOf(id) };
      setAsked(tap);
      backend.readRecipe({ mealId: id, day: toDay(new Date()), ...(text === undefined ? { link } : { text }) }).then(
        // The draft arrives by its own way, a moment before or after this answer.
        () => setTimeout(() => setAsked((last) => (last === tap ? null : last)), 5000),
        (e: Error) => setAsked({ ...tap, problem: e.message }),
      );
    },
    save(id: string, recipe: ReadRecipe) {
      setAsked(null);
      run(backend.addItem('recipes', { id, ...recipe, checkedAt: Date.now() }));
      run(backend.removeItems('recipeDrafts', [id]));
    },
    discard(id: string) {
      setAsked(null);
      run(backend.removeItems('recipeDrafts', [id]));
    },
  };
}
export type Recipes = ReturnType<typeof useRecipes>;
