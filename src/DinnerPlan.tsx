import { type Day, shortDay } from './dates';
import { dinnerName, FIXED_CHOICES, freeKind, KINDS, kindName, kindOf, linkIn, matching, planDays, readLink, sameName, siteOf, type Dinner, type Meal, type MealKind } from './dinners';
import { TrashIcon } from './Icons';
import { RecipeButtons, RecipeLink } from './RecipeBank';
import { RecipeView } from './RecipeView';
import { groupOf } from './recipes';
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

/** A new name can have a link. A saved recipe has one already, and a pasted link is in the name. */
const canHaveLink = (name: string, meals: Meal[]) => !linkIn(name) && !isChoice(name, meals);
const isChoice = (name: string, meals: Meal[]) => FIXED_CHOICES.some((c) => sameName(c, name)) || meals.some((m) => !m.removed && sameName(m.name, name));

const ASK: Record<MealKind, string> = { breakfast: 'What is for breakfast?', lunch: 'What is for lunch?', dinner: 'What is for dinner?', other: 'What is the meal?' };

/** The part of the form for a new item that is only for a meal. */
export function DinnerFields({ day, kind, onKind, plan, name, onName, link, onLink }: { day: Day; kind: MealKind; onKind: (kind: MealKind) => void; plan: Dinners; name: string; onName: (name: string) => void; link: string; onLink: (link: string) => void }) {
  const planned = plan.on(day).find((d) => kindOf(d) === kind);
  const old = planned && dinnerName(planned, plan.meals);
  // A chosen meal keeps the others in sight, so that a wrong tap is easy to correct.
  const typed = isChoice(name, plan.meals) || plan.recent.some((r) => sameName(r, name)) ? '' : name;
  const saved = matching(plan.meals, typed);
  // Words of their own from the last weeks, which are not recipes.
  const recent = plan.recent.filter((r) => !saved.some((m) => sameName(m.name, r)) && r.toLowerCase().includes(typed.trim().toLowerCase()));
  // A recipe has the color of its group. Words of a person have none.
  const choices: TitleRow[] = [
    ...FIXED_CHOICES.map((c) => ({ id: c, name: c, food: 'own' as const })),
    ...recent.map((r) => ({ id: r, name: r, food: 'own' as const, line: 'Used before' })),
    ...saved.map((m) => ({ id: m.name, name: m.name, food: groupOf(m) })),
  ];
  return (
    <>
      <div className="group segmented" role="group" aria-label="Which meal">
        {KINDS.map(([value, label]) => <button key={value} aria-pressed={kind === value} onClick={() => onKind(value)}>{label}</button>)}
      </div>
      {old && !sameName(old, name) && <p className="quiet">Replaces {old}</p>}
      <label className="field">{ASK[kind]}
        <input placeholder="Name or recipe link" maxLength={2000} autoCapitalize="sentences" autoComplete="off" enterKeyHint="done" value={name} onChange={(e) => onName(e.target.value)} />
      </label>
      {canHaveLink(name, plan.meals) && (
        <label className="field">Recipe link (can be empty)
          <input inputMode="url" autoCapitalize="none" autoComplete="off" maxLength={2000} value={link} onChange={(e) => onLink(e.target.value)} />
        </label>
      )}
      <TitleRows kind="one" label="Choices" rows={choices} chosen={choices.filter((c) => sameName(c.id, name)).map((c) => c.id)} onTap={onName} />
    </>
  );
}

/** Plans what the form says, and reads a new link. Gives back the problem to correct, or nothing. */
export function saveDinner({ day, kind, today, plan, recipes, name, link, online }: { day: Day; kind: MealKind; today: Day; plan: Dinners; recipes: Recipes; name: string; link: string; online: boolean }): string {
  // Words in a hidden field do not count.
  const page = canHaveLink(name, plan.meals) ? readLink(link) : '';
  if (page === null) return 'Use a link that starts with https.';
  if (!name.trim() && !page) return 'Write what the meal is, or choose one.';
  if (day < today) return 'Choose today or a later day.';
  const added = plan.choose(day, kind, `${name} ${page}`);
  // The wall saves a link and does not read it.
  if (added && online && !isWall() && !recipes.recipeOf(added.id) && !recipes.draftOf(added.id)) recipes.read(added);
  return '';
}
