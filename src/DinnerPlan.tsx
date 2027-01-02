import { type Day, shortDay } from './dates';
import { useState } from 'react';
import { byName, dinnerName, FIXED_CHOICES, freeKind, KINDS, kindName, kindOf, linkIn, planDays, sameName, siteOf, type Dinner, type MealKind } from './dinners';
import { FoodMark, type Food } from './FoodMark';
import { TrashIcon } from './Icons';
import { RecipeButtons, RecipeLink } from './RecipeBank';
import { RecipeView } from './RecipeView';
import { DateField } from './Pickers';
import { groupOf, inBank, search, servesText } from './recipes';
import { Sheet } from './Sheet';
import { TitleRows, type TitleRow } from './TitleRows';
import type { Dinners } from './useDinners';
import type { Recipes } from './useRecipes';
import { isWall } from './wall';


/** The planned meals of one day, in "Today" and on the day's sheet: "Dinner: Tacos". A day with no meal has no line. Without `onOpen` it is only text. */
export function MealLines({ day, plan, onOpen }: { day: Day; plan: Dinners; onOpen?: ((kind: MealKind) => void) | undefined }) {
  return plan.on(day).map((dinner) => {
    const words = <>{kindName(kindOf(dinner))}: <b>{dinnerName(dinner, plan.meals)}</b></>;
    return onOpen ? <button key={dinner.id} className="dinner-line" onClick={() => onOpen(kindOf(dinner))}>{words}</button> : <p key={dinner.id} className="dinner-line">{words}</p>;
  });
}

/** Two weeks of meals, today first. A tap on a meal opens it, and each day that is not full has a button for one more. */
export function DinnerPlan({ plan, recipes, today, onMeal, onAdd }: { plan: Dinners; recipes: Recipes; today: Day; onMeal: (day: Day, kind: MealKind) => void; onAdd: (day: Day, kind: MealKind) => void }) {
  return (
    <section className="dinner-days" aria-label="Meals">
      {planDays(today).map((day) => {
        const planned = plan.on(day);
        const free = plan.dinners && freeKind(planned);
        const name = day === today ? 'Today' : shortDay(day);
        return (
          <div key={day} role="group" aria-label={name} className={day === today ? 'today' : ''}>
            <span>{name}</span>
            <div>
              {planned.map((dinner) => {
                const status = dinner.mealId && recipes.statusOf(dinner.mealId);
                return (
                  <button key={dinner.id} onClick={() => onMeal(day, kindOf(dinner))}>
                    <small>{kindName(kindOf(dinner))}</small><b>{dinnerName(dinner, plan.meals)}</b>{status && <small>{status}</small>}
                  </button>
                );
              })}
              {free && <button className="add" aria-label={`Add meal, ${name}`} onClick={() => onAdd(day, free)}>+ Add meal</button>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** One meal of one day, with its recipe. */
export function DinnerSheet({ day, kind, today, plan, recipes, onTimer, onClose, onChange, onRemove }: { day: Day; kind: MealKind; today: Day; plan: Dinners; recipes: Recipes; onTimer: (id: string) => void; onClose: () => void; onChange: () => void; onRemove: (dinner: Dinner) => void }) {
  const dinner = plan.on(day).find((d) => kindOf(d) === kind);
  const meal = plan.meals.find((m) => m.id === dinner?.mealId);
  const recipe = meal && recipes.recipeOf(meal.id);
  const about = [
    kindName(kind),
    day === today ? 'Today' : shortDay(day),
    recipe?.link && `From ${siteOf(recipe.link)}`,
    recipe && !recipe.checkedAt && 'Not checked',
    meal && recipes.statusOf(meal.id),
    // Someone removed it on another screen.
    !dinner && 'Not planned',
  ].filter(Boolean).join('. ');
  return (
    <Sheet
      title={dinner ? dinnerName(dinner, plan.meals) : kindName(kind)}
      onClose={onClose}
      stays
      action={dinner && <>
        {day >= today && <button onClick={onChange}>Change</button>}
        <button className="icon" aria-label="Remove meal" onClick={() => { onRemove(dinner); onClose(); }}><TrashIcon /></button>
      </>}
    >
      <p className="quiet">{about}</p>
      {meal && !isWall() && (
        <div className="row">
          <RecipeButtons meal={meal} recipes={recipes} />
          <RecipeLink link={meal.link} />
        </div>
      )}
      {/* A new meal has its own ticks. */}
      {recipe && <RecipeView key={`${day} ${kind} ${recipe.id}`} name={meal.name} recipe={recipe} day={day} onTimer={onTimer} />}
    </Sheet>
  );
}

const MANY = 6;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The part of the form for a new item that is only for a meal (second version, owner, 2027-01-01). One field takes a recipe, a name or a link, and the rows
 * below it follow the letters: the last meals, then what was found. A tap on a row makes it a card with "×", so that a wrong tap has a way back in sight. */
export function DinnerFields({ day, onDay, kind, onKind, today, plan, recipes, text, onText, picked, onPick, onIdeas }: { day: Day; onDay: (day: Day) => void; kind: MealKind; onKind: (kind: MealKind) => void; today: Day; plan: Dinners; recipes: Recipes; text: string; onText: (text: string) => void; picked: string; onPick: (picked: string) => void; onIdeas?: ((ask: string) => void) | undefined }) {
  const [changing, setChanging] = useState(false);
  const planned = plan.on(day).find((d) => kindOf(d) === kind);
  const old = planned && dinnerName(planned, plan.meals);
  const kept = plan.meals.filter((m) => !m.removed);
  const bank = inBank(kept, (id) => Boolean(recipes.recipeOf(id) || recipes.draftOf(id)));
  const foodOf = (name: string): Food => {
    const meal = bank.find((m) => sameName(m.name, name));
    return meal ? groupOf(meal) : 'own';
  };
  const typed = text.trim();
  const link = linkIn(text)?.link;
  const found = typed && !link ? search(bank, (id) => recipes.recipeOf(id)?.ingredients.map((i) => i.line) ?? [], typed).sort(byName) : [];
  // Names with no recipe: the fixed ones, the last words of a person, and a saved name that has no recipe yet.
  const names = typed && !link ? [...FIXED_CHOICES, ...plan.recent, ...kept.filter((m) => !bank.includes(m)).map((m) => m.name)]
    .filter((name, n, all) => name.toLowerCase().includes(typed.toLowerCase()) && all.findIndex((other) => sameName(other, name)) === n).slice(0, 3) : [];
  const rows: TitleRow[] = typed
    ? [...found.slice(0, MANY).map((m) => ({ id: m.name, name: m.name, food: groupOf(m), line: servesText(recipes.recipeOf(m.id)?.servings) })), ...names.map((name) => ({ id: name, name, food: 'own' as const }))]
    : plan.lately.map(({ name }) => ({ id: name, name, food: foodOf(name) }));
  const site = link && siteOf(link);
  return (
    <>
      <button className="meal-when" aria-expanded={changing} onClick={() => setChanging(!changing)}><b>{kindName(kind)}, {day === today ? 'Today' : shortDay(day)}</b><i className="sign" aria-hidden="true" /></button>
      {changing && (
        <>
          <div className="field" role="group" aria-label="Day">Day
            <div className="when-row"><DateField label="Day" value={day} onChange={onDay} /></div>
          </div>
          <div className="group segmented" role="group" aria-label="Which meal">
            {KINDS.map(([value, label]) => <button key={value} aria-pressed={kind === value} onClick={() => onKind(value)}>{label}</button>)}
          </div>
        </>
      )}
      {old && !sameName(old, picked || text) && <p className="quiet">Replaces {old}</p>}
      {picked ? (
        <div className="meal-card" role="group" aria-label="Chosen meal">
          <FoodMark food={foodOf(picked)} />
          <b>{linkIn(picked) ? `Recipe from ${siteOf(linkIn(picked)!.link)}` : picked}</b>
          <button className="icon" aria-label="Choose another meal" onClick={() => onPick('')}>×</button>
        </div>
      ) : (
        <>
          <label className="field">Recipe, name or link
            <input maxLength={2000} autoCapitalize="sentences" autoComplete="off" value={text} onChange={(e) => onText(e.target.value)} />
          </label>
          {site && <TitleRows kind="plain" label="Link" rows={[{ id: text, name: isWall() ? `Use the link from ${site}` : `Get the recipe from ${site}`, food: 'own' }]} onTap={onPick} />}
          {rows.length > 0 && (
            <section className="meal-rows" aria-label={typed ? 'Found' : 'Lately'}>
              <h3>{typed ? 'Found' : 'Lately'}</h3>
              <TitleRows kind="plain" label={typed ? 'Found' : 'Lately'} rows={rows} onTap={onPick} />
              {found.length > MANY && <p className="quiet">{count(found.length - MANY, 'more recipe')}</p>}
            </section>
          )}
          {typed && !link && !rows.some((row) => sameName(row.name, typed)) && (
            <TitleRows kind="plain" label="A name" rows={[{ id: typed, name: `Use "${typed.slice(0, 60)}"`, line: 'A name with no recipe', food: 'own' }]} onTap={onPick} />
          )}
          {onIdeas && !link && <TitleRows kind="open" label="Ideas" rows={[{ id: 'ideas', name: typed ? `Generate ideas for "${typed.slice(0, 60)}"` : 'Generate ideas' }]} onTap={() => onIdeas(typed)} />}
        </>
      )}
    </>
  );
}

/** Plans what the form says, and reads a new link. Gives back the problem to correct, or nothing. `name` is the chosen row, or the letters in the field. */
export function saveDinner({ day, kind, today, plan, recipes, name, online }: { day: Day; kind: MealKind; today: Day; plan: Dinners; recipes: Recipes; name: string; online: boolean }): string {
  if (!name.trim()) return 'Write what the meal is, or choose one.';
  // A link of another kind, such as `javascript:`, is never saved.
  if (/^\s*((javascript|data|vbscript|file):|[a-z][\w+.-]*:\/\/)/i.test(name) && !linkIn(name)) return 'Use a link that starts with https.';
  if (day < today) return 'Choose today or a later day.';
  const added = plan.choose(day, kind, name);
  // The wall saves a link and does not read it.
  if (added && online && !isWall() && !recipes.recipeOf(added.id) && !recipes.draftOf(added.id)) recipes.read(added);
  return '';
}
