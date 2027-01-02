import { useState } from 'react';
import { freeName, MAX_PASTE, RECIPE_GROUPS, type RecipeGroup } from '../functions/src/types';
import type { Backend } from './backend';
import type { Day } from './dates';
import { FIXED_CHOICES, nameFromLink, readLink, sameName, siteOf, type Meal } from './dinners';
import { Help } from './Help';
import { IdeasSheet } from './Ideas';
import { useUnsaved } from './left';
import { RecipeSheet } from './Recipe';
import { fromLines, grouped, groupName, groupOf, inBank, search, SEARCH_FROM, servesText } from './recipes';
import { RecipeView } from './RecipeView';
import { Sheet } from './Sheet';
import { StarterSheet } from './Starters';
import { TitleRows } from './TitleRows';
import type { Dinners } from './useDinners';
import { useOnline } from './useOnline';
import type { Recipes } from './useRecipes';
import { isWall } from './wall';

/** The wall has no way back from another page, so only phones and laptops open a recipe. */
export function RecipeLink({ link }: { link: string | undefined }) {
  // Checked again here, because this is where a wrong kind of link could do harm.
  const page = readLink(link ?? '');
  return page && !isWall() ? <a className="link" href={page} target="_blank" rel="noreferrer">Open recipe</a> : null;
}

/** Gets, checks or changes the ingredients and steps of a recipe. The wall only cooks from it.
 * `onGet` is for the form of the recipe: it has more buttons, and saves first what a person typed. */
export function RecipeButtons({ meal, recipes, onGet }: { meal: Meal; recipes: Recipes; onGet?: () => string | null }) {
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
        : onGet && <><button onClick={() => setOpen(true)}>Ingredients and steps</button><button disabled={!online} onClick={get}>Get recipe again</button></>}
      {open && <RecipeSheet meal={meal} recipes={recipes} onClose={() => setOpen(false)} />}
    </>
  );
}

const Groups = ({ group, onGroup }: { group: RecipeGroup; onGroup: (group: RecipeGroup) => void }) => (
  <div className="field" role="group" aria-label="Group">Group
    <div className="options">{RECIPE_GROUPS.map(([id, name]) => <button key={id} aria-pressed={group === id} onClick={() => onGroup(id)}>{name}</button>)}</div>
  </div>
);

/** The recipe bank: every real recipe, in groups. A tap shows the recipe. `openId` is with the owner, so that the wall waits while a person cooks. */
export function RecipeBank({ backend, plan, recipes, today, openId, onOpen, onTimer, onPlan, onClose }: { backend: Backend; plan: Dinners; recipes: Recipes; today: Day; openId: string | null; onOpen: (id: string | null) => void; onTimer: (id: string) => void; onPlan: (name: string) => void; onClose: () => void }) {
  const [typed, setTyped] = useState('');
  const [adding, setAdding] = useState(false);
  const [asking, setAsking] = useState(false);
  const [starting, setStarting] = useState(false);
  const [showRemoved, setShowRemoved] = useState(false);
  const all = inBank(plan.meals, (id) => Boolean(recipes.recipeOf(id) || recipes.draftOf(id)));
  const kept = all.filter((m) => !m.removed);
  const removed = all.filter((m) => m.removed);
  const found = search(kept, (id) => recipes.recipeOf(id)?.ingredients.map((i) => i.line) ?? [], typed);
  // The saved one, so that a new name or link is used at once. Also one that is not in the list yet: its reading has just started.
  const open = plan.meals.find((m) => m.id === openId);
  const rows = (meals: Meal[], label: string) => (
    <TitleRows kind="open" label={label} onTap={onOpen} rows={meals.map((m) => ({
      id: m.id,
      name: m.name,
      food: groupOf(m),
      line: [servesText(recipes.recipeOf(m.id)?.servings), m.removed ? 'Removed' : recipes.statusOf(m.id) || (m.made === 'new' && 'Not cooked yet')].filter(Boolean).join(' · '),
    }))} />
  );
  return (
    <Sheet title="Recipes" onClose={onClose} action={!isWall() && <button className="primary" onClick={() => setAdding(true)}>+ Add recipe</button>}>
      {!isWall() && <div className="row"><button onClick={() => setAsking(true)}>Ideas from Claude</button><button onClick={() => setStarting(true)}>Starter recipes</button></div>}
      {kept.length >= SEARCH_FROM && <label className="field">Search<input type="search" placeholder="Name or ingredient" autoComplete="off" enterKeyHint="search" maxLength={60} value={typed} onChange={(e) => setTyped(e.target.value)} /></label>}
      {!kept.length && <p className="quiet">No recipes yet.</p>}
      {kept.length > 0 && !found.length && <p className="quiet">No recipe with these letters.</p>}
      {grouped(found).map(({ group, name, meals }) => (
        <section key={group} className="recipe-group" aria-label={name}>
          <h3>{name}<small>{meals.length}</small></h3>
          {rows(meals, name)}
        </section>
      ))}
      {removed.length > 0 && (showRemoved ? rows(removed, 'Removed') : <div className="row"><button onClick={() => setShowRemoved(true)}>Show removed</button></div>)}
      {adding && <AddRecipe plan={plan} recipes={recipes} onClose={() => setAdding(false)} onAdded={(id) => { setAdding(false); onOpen(id); }} />}
      {asking && <IdeasSheet backend={backend} plan={plan} recipes={recipes} today={today} onTimer={onTimer} onClose={() => setAsking(false)} onSaved={(id) => { setAsking(false); onOpen(id); }} />}
      {starting && <StarterSheet backend={backend} plan={plan} recipes={recipes} onClose={() => setStarting(false)} />}
      {open && <RecipePage meal={open} plan={plan} recipes={recipes} today={today} onTimer={onTimer} onPlan={() => onPlan(open.name)} onClose={() => onOpen(null)} />}
    </Sheet>
  );
}

/** One recipe: what it is, then its ingredients and steps at once (owner, 2027-01-01). A person can cook from here. */
function RecipePage({ meal, plan, recipes, today, onTimer, onPlan, onClose }: { meal: Meal; plan: Dinners; recipes: Recipes; today: Day; onTimer: (id: string) => void; onPlan: () => void; onClose: () => void }) {
  const [changing, setChanging] = useState(false);
  const recipe = recipes.recipeOf(meal.id);
  const draft = recipes.draftOf(meal.id);
  const status = recipes.statusOf(meal.id);
  const servings = servesText(recipe?.servings);
  const from = recipe?.link || meal.link;
  const facts = [groupName(groupOf(meal)), servings, from && `From ${siteOf(from)}`, meal.made && (meal.made === 'new' ? 'Made by Claude. Not cooked yet' : 'Made by Claude'), recipe && !recipe.checkedAt && 'Not checked', status, meal.removed && 'Removed'].filter(Boolean);
  return (
    <Sheet
      title={meal.name}
      onClose={onClose}
      stays
      action={!isWall() && <button onClick={() => setChanging(true)}>Change</button>}
    >
      <ul className="recipe-facts" aria-label="About this recipe">{facts.map((fact) => <li key={String(fact)}>{fact}</li>)}</ul>
      {!meal.removed && (
        <div className="row">
          <button className="primary" onClick={onPlan}>Plan for a day</button>
          {(!recipe || draft) && <RecipeButtons meal={meal} recipes={recipes} />}
          <RecipeLink link={meal.link} />
          {meal.made === 'new' && !isWall() && <button onClick={() => plan.changeMeal(meal.id, { made: 'cooked' })}>We cooked it</button>}
        </div>
      )}
      {!recipe && <p className="quiet">{isWall() ? 'This recipe is not read yet. Get it on a phone.' : meal.link ? 'The ingredients and steps are not read yet.' : 'This recipe has no ingredients and steps yet.'}</p>}
      {recipe && <RecipeView key={recipe.id} all name={meal.name} recipe={recipe} day={today} onTimer={onTimer} />}
      {changing && <ChangeRecipe meal={meal} recipes={recipes} others={plan.meals.filter((m) => m.id !== meal.id)} onClose={() => setChanging(false)} onChange={(change) => plan.changeMeal(meal.id, change)} />}
    </Sheet>
  );
}

/** The name, group and link of a recipe. Its ingredients and steps have their own form. */
function ChangeRecipe({ meal, recipes, others, onClose, onChange }: { meal: Meal; recipes: Recipes; others: Meal[]; onClose: () => void; onChange: (change: Partial<Omit<Meal, 'id'>>) => void }) {
  // Null until a person types: the recipe reader can give a better name while this is open.
  const [typed, setName] = useState<string | null>(null);
  const name = typed ?? meal.name;
  const online = useOnline();
  const [link, setLink] = useState(meal.link);
  const [group, setGroup] = useState(groupOf(meal));
  const [problem, setProblem] = useState('');
  useUnsaved([name, link, group], [meal.name, meal.link, groupOf(meal)]);
  /** The saved link, or null if something must be corrected first. */
  const save = () => {
    const page = readLink(link);
    setProblem('');
    if ([...others.filter((m) => !m.removed).map((m) => m.name), ...FIXED_CHOICES].some((n) => sameName(n, name))) setProblem('There is already a recipe with this name.');
    else if (page === null) setProblem('Use a link that starts with https.');
    else {
      const change = { ...(name.trim() !== meal.name && { name: name.trim() }), ...(page !== meal.link && { link: page }), ...(group !== groupOf(meal) && { group }) };
      if (Object.keys(change).length) onChange(change);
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
    <Sheet title={`Change ${meal.name}`} onClose={onClose} action={<button className="primary" disabled={!name.trim()} onClick={saveAndRead}>Save</button>}>
      {problem && <p className="banner" role="alert">{problem}</p>}
      <label className="field">Name<input value={name} maxLength={60} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
      <Groups group={group} onGroup={setGroup} />
      <label className="field">Recipe link (can be empty)<input inputMode="url" autoCapitalize="none" value={link} maxLength={2000} autoComplete="off" onChange={(e) => setLink(e.target.value)} /></label>
      <div className="row">
        {!meal.removed && name.trim() && <RecipeButtons meal={meal} recipes={recipes} onGet={save} />}
        {meal.removed
          ? <button onClick={() => andClose({ removed: false })}>Bring back</button>
          : <button className="lose" onClick={() => andClose({ removed: true })}>Remove recipe</button>}
      </div>
    </Sheet>
  );
}

const WAYS = [['link', 'Link'], ['paste', 'Paste text'], ['hand', 'Write it myself']] as const;

/** A new recipe: from a link, where the link is the only field (owner, 2027-01-01), from pasted text, or typed with no AI. */
function AddRecipe({ plan, recipes, onClose, onAdded }: { plan: Dinners; recipes: Recipes; onClose: () => void; onAdded: (id: string) => void }) {
  const online = useOnline();
  const [way, setWay] = useState<(typeof WAYS)[number][0]>('link');
  const [link, setLink] = useState('');
  const [pasted, setPasted] = useState('');
  const [name, setName] = useState('');
  const [group, setGroup] = useState<RecipeGroup>('mains');
  const [servings, setServings] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [steps, setSteps] = useState('');
  const [problem, setProblem] = useState('');
  useUnsaved([link, pasted, name, servings, ingredients, steps], ['', '', '', '', '', '']);
  const kept = plan.meals.filter((m) => !m.removed);
  const names = plan.meals.map((m) => m.name);
  const save = () => {
    if (way === 'hand') {
      const recipe = fromLines(servings, ingredients, steps);
      if ([...kept.map((m) => m.name), ...FIXED_CHOICES].some((n) => sameName(n, name))) return setProblem('There is already a recipe with this name.');
      if (!recipe.steps.length) return setProblem('Write one step or more, each on its own line.');
      const id = plan.addMeal({ name: name.trim(), link: '', group });
      recipes.save(id, recipe);
      return onAdded(id);
    }
    if (way === 'paste') {
      const id = plan.addMeal({ name: freeName('New recipe', '', names), link: '', autoName: true });
      recipes.read({ id, link: '' }, pasted);
      return onAdded(id);
    }
    const page = readLink(link);
    if (!page) return setProblem('Use a link that starts with https.');
    const known = kept.find((m) => m.link === page);
    if (known) return setProblem(`This link is saved as ${known.name}.`);
    const id = plan.addMeal({ name: nameFromLink(page, names), link: page, autoName: true });
    recipes.read({ id, link: page });
    onAdded(id);
  };
  const ready = way === 'hand' ? Boolean(name.trim() && steps.trim()) : online && Boolean((way === 'link' ? link : pasted).trim());
  return (
    <Sheet title="New recipe" onClose={onClose}
      help={way !== 'hand' && <Help about="New recipe">Claude reads the page or the text and gives the name, the ingredients and the steps. Some sites do not let AI readers in: then paste the text.</Help>}
      action={<button className="primary" disabled={!ready} onClick={save}>{way === 'hand' ? 'Save recipe' : way === 'link' ? 'Get recipe' : 'Read this text'}</button>}>
      <div className="group segmented" role="group" aria-label="How to add">
        {WAYS.map(([id, label]) => <button key={id} aria-pressed={way === id} onClick={() => { setWay(id); setProblem(''); }}>{label}</button>)}
      </div>
      {problem && <p className="banner" role="alert">{problem}</p>}
      {way !== 'hand' && !online && <p className="quiet">You are offline. "Write it myself" works with no connection.</p>}
      {way === 'link' && <>
        <label className="field">Recipe link<input inputMode="url" autoCapitalize="none" autoComplete="off" enterKeyHint="done" maxLength={2000} value={link} onChange={(e) => setLink(e.target.value)} /></label>
      </>}
      {way === 'paste' && <>
        <label className="field">Paste the recipe here<textarea rows={10} maxLength={MAX_PASTE} value={pasted} onChange={(e) => setPasted(e.target.value)} /></label>
      </>}
      {way === 'hand' && <>
        <label className="field">Name<input value={name} maxLength={60} autoComplete="off" autoCapitalize="sentences" onChange={(e) => setName(e.target.value)} /></label>
        <Groups group={group} onGroup={setGroup} />
        <label className="field">Servings (can be empty)<input value={servings} maxLength={60} autoComplete="off" onChange={(e) => setServings(e.target.value)} /></label>
        <label className="field">Ingredients, one on each line<textarea rows={6} maxLength={6000} value={ingredients} onChange={(e) => setIngredients(e.target.value)} /></label>
        <label className="field">Steps, one on each line<textarea rows={8} maxLength={12000} value={steps} onChange={(e) => setSteps(e.target.value)} /></label>
      </>}
    </Sheet>
  );
}
