import { useEffect, useState } from 'react';
import { MAX_PASTE, type ReadRecipe } from '../functions/src/types';
import { siteOf, type Meal } from './dinners';
import { Sheet } from './Sheet';
import { useOnline } from './useOnline';
import type { Recipes } from './useRecipes';

/** Gets a recipe with AI and checks it. Only on phones and laptops: it needs much typing. */
export function RecipeSheet({ meal, recipes, onClose }: { meal: Pick<Meal, 'id' | 'name' | 'link'>; recipes: Recipes; onClose: () => void }) {
  const online = useOnline();
  const [now, setNow] = useState(Date.now);
  const [pasted, setPasted] = useState('');
  const draft = recipes.draftOf(meal.id);
  const recipe = recipes.recipeOf(meal.id);
  const refused = recipes.refusedOf(meal.id);
  const reading = recipes.isReading(meal.id, now);
  useEffect(() => {
    if (!reading) return;
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, [reading]);

  if (!reading && !refused && draft?.state === 'ready' && draft.recipe) {
    return (
      <RecipeForm
        // Another reading starts a new form.
        key={draft.startedAt}
        title={`Check ${meal.name}`}
        recipe={draft.recipe}
        onClose={onClose}
        onSave={(checked) => { recipes.save(meal.id, checked); onClose(); }}
        onDiscard={() => { recipes.discard(meal.id); onClose(); }}
      />
    );
  }
  if (reading) {
    return (
      <Sheet title={meal.name} onClose={onClose}>
        <p className="detail" role="status">Reading the recipe. This can take a minute.</p>
        <p className="quiet">You can close this. The result waits on the meal.</p>
      </Sheet>
    );
  }
  if (recipe && !draft && !refused) {
    return (
      <RecipeForm
        title={meal.name}
        recipe={recipe}
        onClose={onClose}
        onSave={(checked) => { recipes.save(meal.id, checked); onClose(); }}
      />
    );
  }
  const problem = refused || (draft?.state === 'failed' ? draft.problem : draft && 'The recipe reader did not finish. Try again.');
  const close = () => {
    // The checked recipe is still good, so a failed second reading must not hide it.
    if (recipe && draft) recipes.discard(meal.id);
    onClose();
  };
  return (
    <Sheet title={meal.name} onClose={close}>
      {problem && <p className="banner" role="alert">{problem}</p>}
      {problem && meal.link && <div className="row"><button disabled={!online} onClick={() => recipes.read(meal)}>Try again</button></div>}
      <label className="field">Paste the recipe here
        <textarea rows={10} maxLength={MAX_PASTE} value={pasted} onChange={(e) => setPasted(e.target.value)} />
      </label>
      <div className="row"><button className="primary" disabled={!online || !pasted.trim()} onClick={() => recipes.read(meal, pasted)}>Read this text</button></div>
      {!online && <p className="quiet">You are offline.</p>}
    </Sheet>
  );
}

const without = <T,>(items: T[], i: number) => items.filter((_, n) => n !== i);
const withChange = <T,>(items: T[], i: number, change: Partial<T>) => items.map((item, n) => (n === i ? { ...item, ...change } : item));
const Mark = ({ on }: { on: boolean | undefined }) => (on ? <b className="overdue">Check this</b> : null);

function RecipeForm({ title, recipe, onClose, onSave, onDiscard }: { title: string; recipe: ReadRecipe; onClose: () => void; onSave: (recipe: ReadRecipe) => void; onDiscard?: () => void }) {
  const [servings, setServings] = useState(recipe.servings);
  // `page` keeps the line of the page in sight when a person changes it.
  const [ingredients, setIngredients] = useState(() => recipe.ingredients.map((i) => ({ ...i, page: i.line })));
  const [steps, setSteps] = useState(recipe.steps);
  const kept = steps.filter((s) => s.text.trim());
  const save = () => onSave({
    servings: servings.trim(),
    link: recipe.link,
    ingredients: ingredients.filter((i) => i.line.trim()).map(({ group, line, amount, name, page }) =>
      line === page ? { group, line, amount, name } : { group, line: line.trim(), amount: null, name: line.trim() }),
    steps: kept.map(({ text, minutes }) => ({ text: text.trim(), minutes })),
  });
  return (
    <Sheet title={title} onClose={onClose} action={<button className="primary" disabled={!kept.length} onClick={save}>Save recipe</button>}>
      <div className="row">
        {recipe.link && <a className="link" href={recipe.link} target="_blank" rel="noreferrer">From {siteOf(recipe.link)}</a>}
        {onDiscard && <button onClick={onDiscard}>Discard</button>}
      </div>
      {onDiscard && <p>AI wrote this. Compare it with the page before you save.</p>}
      <label className="field">Servings<input value={servings} maxLength={60} autoComplete="off" onChange={(e) => setServings(e.target.value)} /></label>
      <section className="recipe-part" aria-label="Ingredients">
        <h3>Ingredients</h3>
        {ingredients.map((item, i) => (
          <div key={i} className="recipe-line">
            {item.group && item.group !== ingredients[i - 1]?.group && <h4>{item.group}</h4>}
            <input aria-label={`Ingredient ${i + 1}`} value={item.line} maxLength={300} autoComplete="off" onChange={(e) => setIngredients(withChange(ingredients, i, { line: e.target.value, check: false }))} />
            <button className="icon" aria-label={`Remove ingredient ${i + 1}`} onClick={() => setIngredients(without(ingredients, i))}>×</button>
            {(item.check || item.line !== item.page) && <p className="quiet"><Mark on={item.check} /> {item.page && item.line !== item.page && `Before: ${item.page}`}</p>}
          </div>
        ))}
        <button onClick={() => setIngredients([...ingredients, { group: ingredients.at(-1)?.group ?? null, line: '', amount: null, name: '', page: '' }])}>Add ingredient</button>
      </section>
      <section className="recipe-part" aria-label="Steps">
        <h3>Steps</h3>
        {steps.map((step, i) => (
          <div key={i} className="recipe-line">
            <textarea aria-label={`Step ${i + 1}`} rows={3} maxLength={400} value={step.text} onChange={(e) => setSteps(withChange(steps, i, { text: e.target.value, check: false }))} />
            <button className="icon" aria-label={`Remove step ${i + 1}`} onClick={() => setSteps(without(steps, i))}>×</button>
            <label className="recipe-minutes">Timer, minutes
              <input inputMode="decimal" aria-label={`Timer for step ${i + 1}, minutes`} value={step.minutes ?? ''} maxLength={4} autoComplete="off" onChange={(e) => {
                const minutes = Number(e.target.value);
                if (Number.isFinite(minutes)) setSteps(withChange(steps, i, { minutes: minutes || null }));
              }} />
              <Mark on={step.check} />
            </label>
          </div>
        ))}
        <button onClick={() => setSteps([...steps, { text: '', minutes: null }])}>Add step</button>
      </section>
    </Sheet>
  );
}
