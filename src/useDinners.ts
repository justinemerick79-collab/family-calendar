import { useEffect, useMemo, useState } from 'react';
import type { Backend } from './backend';
import type { Day } from './dates';
import { dinnersFrom, FIXED_CHOICES, moved, sameName, type Dinner, type Meal } from './dinners';
import { newItemId } from './lists';
import { useList } from './useList';

const NO_MEALS: Meal[] = [];

/** The dinner plan and the saved meals, live, with the changes that a person can make. */
export function useDinners(backend: Backend, today: Day) {
  const { items, error, run } = useList(backend, 'meals');
  const meals = items ?? NO_MEALS;
  const [loaded, setLoaded] = useState<Dinner[]>();
  const [loadError, setLoadError] = useState('');
  const since = dinnersFrom(today);
  useEffect(() => backend.watchDinners(since, setLoaded, setLoadError), [backend, since]);
  // Undefined until the first load, so that no day says "not planned" by mistake.
  const dinners = useMemo(() => loaded && new Map(loaded.map((d) => [d.day, d])), [loaded]);

  const plan = (day: Day, mealId: string, name: string) => run(backend.saveDinners([{ id: day, day, mealId, name }], []));
  return {
    dinners,
    meals,
    error: error || loadError,
    /** Plans a saved meal, a fixed choice, or a new name, which it saves as a meal. */
    choose(day: Day, typed: string) {
      const name = typed.trim();
      const fixed = FIXED_CHOICES.find((c) => sameName(c, name));
      if (fixed) return plan(day, '', fixed);
      const meal = meals.find((m) => sameName(m.name, name));
      const id = meal?.id ?? newItemId();
      if (!meal) run(backend.addItem('meals', { id, name, link: '', removed: false, createdAt: Date.now() }));
      else if (meal.removed) run(backend.changeItem('meals', id, { removed: false }));
      plan(day, id, meal?.name ?? name);
    },
    move(from: Day, to: Day) {
      const { save, remove } = moved(dinners ?? new Map(), from, to);
      run(backend.saveDinners(save, remove));
    },
    clear: (day: Day) => run(backend.saveDinners([], [day])),
    putBack: (dinner: Dinner) => run(backend.saveDinners([dinner], [])),
    changeMeal: (id: string, change: Partial<Omit<Meal, 'id'>>) => run(backend.changeItem('meals', id, change)),
  };
}
export type Dinners = ReturnType<typeof useDinners>;
