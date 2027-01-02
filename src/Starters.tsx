import { useRef, useState } from 'react';
import { RECIPE_GROUPS, type IdeasRequest } from '../functions/src/types';
import { messageOf, type Backend } from './backend';
import { toDay } from './dates';
import { sameName } from './dinners';
import { useUnsaved } from './left';
import { STARTERS } from './prompts';
import { Help } from './Help';
import { Sheet } from './Sheet';
import { TitleRows } from './TitleRows';
import type { Dinners } from './useDinners';
import { useOnline } from './useOnline';
import type { Recipes } from './useRecipes';

/** A starter set (owner, 2027-01-01): common family dishes to tick. Claude writes each ticked one, one paid call each, and it is saved at once:
 * the tick and "Add" are the choice of the parent. No site is read. Only the name and one line of the dish go to Claude. */
export function StarterSheet({ backend, plan, recipes, onClose }: { backend: Backend; plan: Dinners; recipes: Recipes; onClose: () => void }) {
  const online = useOnline();
  const [ticked, setTicked] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [added, setAdded] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  // A closed window stops after the recipe that is written now, which is saved: it was paid for.
  const closed = useRef(false);
  useUnsaved([ticked.length > 0, busy], [false, '']);
  const has = (name: string) => added.includes(name) || plan.meals.some((m) => !m.removed && sameName(m.name, name));

  const add = async () => {
    setProblem('');
    const todo = STARTERS.filter((s) => ticked.includes(s.name) && !has(s.name));
    for (const [n, { name, group, line }] of todo.entries()) {
      if (closed.current) return;
      setBusy(`Claude writes ${name} (${n + 1} of ${todo.length}).`);
      try {
        const request: IdeasRequest = { job: 'write', day: toDay(new Date()), ask: 'A family recipe', have: '', idea: { name, line, minutes: null } };
        const answer = await backend.askIdeas(request);
        if (!('written' in answer)) throw new Error('problem' in answer ? answer.problem : 'Claude did not finish the answer. Try again.');
        recipes.save(plan.addMeal({ name, link: '', group, made: 'new' }), answer.written.recipe);
        setAdded((now) => [...now, name]);
        setTicked((now) => now.filter((t) => t !== name));
      } catch (e) {
        // The others stay ticked, for a second try or for tomorrow.
        setProblem(`${name}: ${messageOf(e)}`);
        break;
      }
    }
    setBusy('');
  };

  const open = ticked.filter((name) => !has(name)).length;
  return (
    <Sheet title="Starter recipes" onClose={() => { closed.current = true; onClose(); }}
      help={<Help about="Starter recipes">Claude writes a recipe for each dish that you tick. Each dish is one request, of the 20 for a day. You can change each recipe later.</Help>}
      action={<button className="primary" disabled={!online || Boolean(busy) || !open} onClick={() => void add()}>{open ? `Add ${open}` : 'Add'}</button>}>
      {problem && <p className="banner" role="alert">{problem}</p>}
      {busy && <p className="detail" role="status">{busy} This can take a minute for each recipe.</p>}
      {!online && <p className="quiet">You are offline. Claude needs a connection.</p>}
      {added.length > 0 && !busy && <p className="detail" role="status">{added.length === 1 ? '1 recipe is' : `${added.length} recipes are`} in your recipes.</p>}
      {RECIPE_GROUPS.map(([id, title]) => {
        const dishes = STARTERS.filter((s) => s.group === id);
        const free = dishes.filter((s) => !has(s.name)).map((s) => s.name);
        const isAll = free.length > 0 && free.every((name) => ticked.includes(name));
        return dishes.length > 0 && (
          <section className="recipe-group" key={id} aria-label={title}>
            <div className="titled">
              <h3>{title}</h3>
              {free.length > 1 && <button aria-label={`Select all: ${title}`} aria-pressed={isAll} disabled={Boolean(busy)}
                onClick={() => setTicked((now) => [...now.filter((t) => !free.includes(t)), ...(isAll ? [] : free)])}>Select all</button>}
            </div>
            <TitleRows kind="many" label={title} chosen={ticked} disabled={Boolean(busy)}
              rows={dishes.map(({ name, line }) => ({ id: name, name, line: has(name) ? 'In your recipes' : line, off: has(name) }))}
              onTap={(name) => setTicked((now) => (now.includes(name) ? now.filter((t) => t !== name) : [...now, name]))} />
          </section>
        );
      })}
    </Sheet>
  );
}
