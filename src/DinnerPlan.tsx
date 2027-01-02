import { useState } from 'react';
import { type Day, shortDay } from './dates';
import { byName, dinnerName, FIXED_CHOICES, freeKind, KINDS, kindName, kindOf, linkIn, matching, planDays, readLink, sameName, siteOf, type Dinner, type Meal, type MealKind } from './dinners';
import { TrashIcon } from './Icons';
import { useUnsaved } from './left';
import { RecipeSheet } from './Recipe';
import { RecipeView } from './RecipeView';
import { Sheet } from './Sheet';
import type { Dinners } from './useDinners';
import { useOnline } from './useOnline';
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

/** The wall has no way back from another page, so only phones and laptops open a recipe. */
function RecipeLink({ link }: { link: string | undefined }) {
  // Checked again here, because this is where a wrong kind of link could do harm.
  const page = readLink(link ?? '');
  return page && !isWall() ? <a className="link" href={page} target="_blank" rel="noreferrer">Open recipe</a> : null;
}

/** Gets, checks or changes the recipe of a meal. The wall only cooks from it.
 * `onGet` is for the sheet of the meal: it has more buttons, and saves first what a person typed. */
function RecipeButtons({ meal, recipes, onGet }: { meal: Meal; recipes: Recipes; onGet?: () => string | null }) {
  const [open, setOpen] = useState(false);
  const online = useOnline();
  if (isWall()) return null;
  const draft = recipes.draftOf(meal.id);
  const recipe = recipes.recipeOf(meal.id);
  const get = () => {
    const link = onGet ? onGet() : meal.link;
    if (link === null) return;
    if (link) recipes.read({ id: meal.id, link });
    setOpen(true);
  };
  return (
    <>
      {draft ? <button className="primary" onClick={() => setOpen(true)}>{draft.state === 'ready' ? 'Check recipe' : recipes.isReading(meal.id, Date.now()) ? 'Reading the recipe' : 'Get recipe'}</button>
        : !recipe ? <button disabled={!online} onClick={get}>Get recipe</button>
        : onGet && <><button onClick={() => setOpen(true)}>Change recipe</button><button disabled={!online} onClick={get}>Get recipe again</button></>}
      {open && <RecipeSheet meal={meal} recipes={recipes} onClose={() => setOpen(false)} />}
    </>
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
  const saved = matching(plan.meals, typed).map((m) => m.name);
  // Words of their own from the last weeks, which are not recipes.
  const recent = plan.recent.filter((r) => !saved.some((n) => sameName(n, r)) && r.toLowerCase().includes(typed.trim().toLowerCase()));
  const choices = [...FIXED_CHOICES, ...recent, ...saved];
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
      <div className="options" role="group" aria-label="Choices">
        {choices.map((choice) => <button key={choice} aria-pressed={sameName(choice, name)} onClick={() => onName(choice)}>{choice}</button>)}
      </div>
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

/** Every saved meal. A tap opens it, to change or remove it. */
export function AllMeals({ plan, recipes, onClose }: { plan: Dinners; recipes: Recipes; onClose: () => void }) {
  const [editingId, setEditing] = useState<string | null>(null);
  // The saved one, so that a new link is used at once.
  const editing = plan.meals.find((m) => m.id === editingId);
  const [showRemoved, setShowRemoved] = useState(false);
  const kept = plan.meals.filter((m) => !m.removed).sort(byName);
  const removed = plan.meals.filter((m) => m.removed).sort(byName);
  const rows = (meals: Meal[]) => <div className="options">{meals.map((m) => <button key={m.id} onClick={() => setEditing(m.id)}>{m.name}{m.removed ? ' (removed)' : recipes.statusOf(m.id) && ` (${recipes.statusOf(m.id).toLowerCase()})`}</button>)}</div>;
  return (
    <Sheet title="All meals" onClose={onClose}>
      {kept.length ? rows(kept) : <p className="quiet">No meals yet.</p>}
      {removed.length > 0 && (showRemoved ? rows(removed) : <div className="row"><button onClick={() => setShowRemoved(true)}>Show removed</button></div>)}
      {editing && (
        <MealSheet
          meal={editing}
          recipes={recipes}
          others={plan.meals.filter((m) => m.id !== editing.id)}
          onClose={() => setEditing(null)}
          onChange={(change) => plan.changeMeal(editing.id, change)}
        />
      )}
    </Sheet>
  );
}

function MealSheet({ meal, recipes, others, onClose, onChange }: { meal: Meal; recipes: Recipes; others: Meal[]; onClose: () => void; onChange: (change: Partial<Omit<Meal, 'id'>>) => void }) {
  // Null until a person types: the recipe reader can give a better name while this is open.
  const [typed, setName] = useState<string | null>(null);
  const name = typed ?? meal.name;
  const online = useOnline();
  const [link, setLink] = useState(meal.link);
  const [problem, setProblem] = useState('');
  useUnsaved([name, link], [meal.name, meal.link]);
  /** The saved link, or null if something must be corrected first. */
  const save = () => {
    const page = readLink(link);
    setProblem('');
    if ([...others.map((m) => m.name), ...FIXED_CHOICES].some((n) => sameName(n, name))) setProblem('There is already a meal with this name.');
    else if (page === null) setProblem('Use a link that starts with https.');
    else {
      if (name.trim() !== meal.name || page !== meal.link) onChange({ ...(name.trim() !== meal.name && { name: name.trim() }), link: page });
      setLink(page);
      return page;
    }
    return null;
  };
  /** A new link is read at once. So is a link that nobody has read. */
  const saveAndRead = () => {
    const page = save();
    if (page === null) return;
    const isNew = page !== meal.link || (!recipes.recipeOf(meal.id) && !recipes.draftOf(meal.id));
    if (page && isNew && online && !meal.removed && !isWall()) recipes.read({ id: meal.id, link: page });
    onClose();
  };
  const andClose = (change: Partial<Omit<Meal, 'id'>>) => {
    onChange(change);
    onClose();
  };
  return (
    <Sheet title={meal.name} onClose={onClose} action={<button className="primary" disabled={!name.trim()} onClick={saveAndRead}>Save</button>}>
      {problem && <p className="banner" role="alert">{problem}</p>}
      <label className="field">Meal<input value={name} maxLength={60} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
      <label className="field">Recipe link (can be empty)<input inputMode="url" autoCapitalize="none" value={link} maxLength={2000} autoComplete="off" onChange={(e) => setLink(e.target.value)} /></label>
      <div className="row">
        {!meal.removed && name.trim() && <RecipeButtons meal={meal} recipes={recipes} onGet={save} />}
        <RecipeLink link={meal.link} />
        {meal.removed
          ? <button onClick={() => andClose({ removed: false })}>Bring back</button>
          : !isWall() && <button className="lose" onClick={() => andClose({ removed: true })}>Remove meal</button>}
      </div>
    </Sheet>
  );
}
