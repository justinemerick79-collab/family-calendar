import { useEffect, useMemo, useState } from 'react';
import type { Backend } from './backend';
import type { Day } from './dates';
import { byDay, dinnersFrom, FIXED_CHOICES, lately, linkIn, nameFromLink, recentNames, sameName, toDinner, type Dinner, type Meal, type MealKind } from './dinners';
import { newItemId } from './lists';
import { useList } from './useList';

const NO_MEALS: Meal[] = [];
const NO_DINNERS: Dinner[] = [];

/** The planned meals and the saved recipes, live, with the changes that a person can make. */
export function useDinners(backend: Backend, today: Day) {
  const { items, error, run } = useList(backend, 'meals');
  const meals = items ?? NO_MEALS;
  const [loaded, setLoaded] = useState<Dinner[]>();
  const [loadError, setLoadError] = useState('');
  const since = dinnersFrom(today);
  useEffect(() => backend.watchDinners(since, setLoaded, setLoadError), [backend, since]);
  // Undefined until the first load, so that no form says that a day is free by mistake.
  const dinners = useMemo(() => loaded && byDay(loaded), [loaded]);
  const recent = useMemo(() => recentNames(loaded ?? []), [loaded]);
  const latest = useMemo(() => lately(loaded ?? [], meals), [loaded, meals]);

  const plan = (day: Day, kind: MealKind, mealId: string, name: string) => run(backend.saveDinners([toDinner(day, kind, mealId, name)], []));
  return {
    dinners,
    /** The meals of one day, in the order of the day. */
    on: (day: Day) => dinners?.get(day) ?? NO_DINNERS,
    recent,
    /** The last different meals that were planned, for the form of a new meal. */
    lately: latest,
    meals,
    error: error || loadError,
    /** Plans a saved recipe, a fixed choice, a new link, which it saves as a recipe, or words of your own, which stay on that day. Gives back the recipe of a link. */
    choose(day: Day, kind: MealKind, typed: string): Pick<Meal, 'id' | 'link'> | undefined {
      const found = linkIn(typed);
      if (found) {
        const { link, rest } = found;
        const known = meals.find((m) => m.link === link) ?? meals.find((m) => rest && !m.link && sameName(m.name, rest));
        const id = known?.id ?? newItemId();
        const name = known?.name ?? nameFromLink(link, meals.map((m) => m.name));
        const own = rest && !meals.some((m) => sameName(m.name, rest)) ? rest.slice(0, 60) : '';
        if (known) run(backend.changeItem('meals', id, { link, removed: false }));
        else run(backend.addItem('meals', { id, name: own || name, link, removed: false, createdAt: Date.now(), autoName: !own }));
        plan(day, kind, id, known ? name : own || name);
        return { id, link };
      }
      const name = typed.trim().slice(0, 60);
      const fixed = FIXED_CHOICES.find((c) => sameName(c, name));
      const meal = fixed ? undefined : meals.find((m) => sameName(m.name, name));
      if (meal?.removed) run(backend.changeItem('meals', meal.id, { removed: false }));
      plan(day, kind, meal?.id ?? '', fixed ?? meal?.name ?? name);
      return undefined;
    },
    /** A new recipe in the bank. Gives back its ID. */
    addMeal(fields: Pick<Meal, 'name' | 'link'> & Partial<Pick<Meal, 'autoName' | 'group' | 'made'>>): string {
      const id = newItemId();
      run(backend.addItem('meals', { id, removed: false, createdAt: Date.now(), ...fields }));
      return id;
    },
    clear: (dinner: Dinner) => run(backend.saveDinners([], [dinner.id])),
    putBack: (dinner: Dinner) => run(backend.saveDinners([dinner], [])),
    changeMeal: (id: string, change: Partial<Omit<Meal, 'id'>>) => run(backend.changeItem('meals', id, change.name ? { ...change, autoName: false } : change)),
  };
}
export type Dinners = ReturnType<typeof useDinners>;
