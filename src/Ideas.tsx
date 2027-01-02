import { useState } from 'react';
import { freeName, MAX_ASK, MAX_HAVE, type Idea, type IdeasRequest, type Written } from '../functions/src/types';
import { messageOf, type Backend } from './backend';
import { toDay, type Day } from './dates';
import { askedBefore, isPreset, PRESETS, promptId, timeText, tooMany, USE_WHAT } from './prompts';
import { useUnsaved } from './left';
import { groupName, servesText } from './recipes';
import { RecipeView } from './RecipeView';
import { Help } from './Help';
import { Sheet } from './Sheet';
import { TitleRows } from './TitleRows';
import type { Dinners } from './useDinners';
import { useList } from './useList';
import { useOnline } from './useOnline';
import type { Recipes } from './useRecipes';

const NONE: never[] = [];
/** The part of a request that one button chooses. `Omit` alone loses the fields of each job. */
type Job<R = IdeasRequest> = R extends unknown ? Omit<R, 'day' | 'ask' | 'have'> : never;

/** Ideas and recipes from Claude. Each button that asks costs money, so only a tap asks, and nothing is saved before "Save recipe".
 * Only on phones and laptops: the wall only cooks. */
export function IdeasSheet({ backend, plan, recipes, today, start = '', onTimer, onClose, onSaved }: { backend: Backend; plan: Dinners; recipes: Recipes; today: Day; start?: string; onTimer: (id: string) => void; onClose: () => void; onSaved: (id: string, name: string) => void }) {
  const online = useOnline();
  const { items: prompts = NONE, run } = useList(backend, 'recipePrompts');
  // The words that a person typed in the form of a meal. Nothing is sent before "Get ideas".
  const [ask, setAsk] = useState(start);
  const [have, setHave] = useState('');
  const [change, setChange] = useState('');
  const [ideas, setIdeas] = useState<Idea[]>();
  const [written, setWritten] = useState<Written>();
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  // An answer that is not saved yet is lost with the window, and it was paid for.
  useUnsaved([Boolean(ideas), Boolean(written), ask, have], [false, false, start, '']);

  const send = async (job: string, request: Job) => {
    if (!ask.trim()) return setProblem('Write what you want to cook, or choose a request.');
    if (ask === USE_WHAT && !have.trim()) return setProblem('Write what you have at home.');
    setProblem('');
    setBusy(job);
    try {
      const answer = await backend.askIdeas({ ...request, day: toDay(new Date()), ask, have } as IdeasRequest);
      if ('problem' in answer) setProblem(answer.problem);
      else if ('ideas' in answer) setIdeas(answer.ideas);
      else setWritten(answer.written);
      if (!('problem' in answer)) setChange('');
    } catch (e) {
      setProblem(messageOf(e));
    }
    setBusy('');
  };
  const getIdeas = () => {
    // Only words of their own are remembered: the ready-made requests are always there.
    if (ask.trim() && !isPreset(ask)) {
      const id = promptId(ask);
      run(backend.addItem('recipePrompts', { id, text: ask.trim(), usedAt: Date.now() }));
      const old = tooMany(prompts, id);
      if (old.length) run(backend.removeItems('recipePrompts', old));
    }
    void send('Looking for ideas.', { job: 'ideas', ...(ideas && { before: ideas.map((i) => i.name) }), ...(change.trim() && { change }) });
  };
  const save = () => {
    if (!written) return;
    const name = freeName(written.name, '', plan.meals.map((m) => m.name));
    const id = plan.addMeal({ name, link: '', group: written.group, made: 'new' });
    recipes.save(id, written.recipe);
    onSaved(id, name);
  };

  const alert = problem && <p className="banner" role="alert">{problem}</p>;
  const wait = busy && <p className="detail" role="status">{busy} This can take a minute.</p>;
  const offline = !online && <p className="quiet">You are offline. Ideas need a connection.</p>;
  const changeField = (label: string, hint: string) => (
    <label className="field">{label}<input placeholder={hint} maxLength={MAX_ASK} autoComplete="off" value={change} onChange={(e) => setChange(e.target.value)} /></label>
  );

  if (written) {
    const servings = servesText(written.recipe.servings);
    return (
      <Sheet title={written.name} onClose={onClose} action={<button className="primary" disabled={Boolean(busy)} onClick={save}>Save recipe</button>}>
        <ul className="recipe-facts" aria-label="About this recipe">{[groupName(written.group), servings, 'Generated. Not cooked yet'].filter(Boolean).map((fact) => <li key={fact as string}>{fact}</li>)}</ul>
        <div className="row"><button disabled={Boolean(busy)} onClick={() => { setWritten(undefined); setProblem(''); }}>Back to the ideas</button></div>
        {alert}
        {wait}
        {offline}
        {changeField('Change it', 'No mushrooms, or ready in 30 minutes')}
        <div className="row"><button disabled={!online || Boolean(busy) || !change.trim()} onClick={() => void send('Writing the recipe again.', { job: 'change', written, change })}>Change recipe</button></div>
        {/* Another recipe starts with no ticks. */}
        <RecipeView key={JSON.stringify(written.recipe.steps)} name={written.name} recipe={{ ...written.recipe, id: 'idea', checkedAt: 0 }} day={today} onTimer={onTimer} />
      </Sheet>
    );
  }
  if (ideas) {
    return (
      <Sheet title="Ideas" onClose={onClose}>
        <p className="quiet">{ask}{have.trim() && `. At home: ${have.trim()}`}</p>
        <div className="row"><button disabled={Boolean(busy)} onClick={() => { setIdeas(undefined); setProblem(''); }}>Ask for something else</button></div>
        {alert}
        {wait}
        {offline}
        <ul className="ideas" aria-label="Ideas">
          {ideas.map((idea) => (
            <li key={idea.name}>
              <button disabled={!online || Boolean(busy)} onClick={() => void send(`Writing the recipe for ${idea.name}.`, { job: 'write', idea })}>
                <b>{idea.name}</b>{idea.minutes && <small>{timeText(idea.minutes)}</small>}<span>{idea.line}</span>
              </button>
            </li>
          ))}
        </ul>
        {changeField('Change the ideas (can be empty)', 'No fish, or something faster')}
        <div className="row"><button disabled={!online || Boolean(busy)} onClick={getIdeas}>Get other ideas</button></div>
      </Sheet>
    );
  }
  const before = askedBefore(prompts);
  return (
    <Sheet title="Generate ideas" onClose={onClose} help={<Help about="Generate ideas">The words on this page go to Claude, an AI service of Anthropic, and nothing else. Each request costs a few cents.</Help>} action={<button className="primary" disabled={!online || Boolean(busy)} onClick={getIdeas}>Get ideas</button>}>
      {alert}
      {wait}
      {offline}
      <label className="field">What do you want to cook?<input placeholder="A soup for a cold day" maxLength={MAX_ASK} autoComplete="off" autoCapitalize="sentences" value={ask} onChange={(e) => setAsk(e.target.value)} /></label>
      <TitleRows kind="one" label="Requests" rows={PRESETS.map((preset) => ({ id: preset, name: preset }))} chosen={[ask]} onTap={setAsk} />
      <label className="field">What we have at home (can be empty)<textarea rows={3} placeholder="Chicken, rice, a bag of spinach" maxLength={MAX_HAVE} value={have} onChange={(e) => setHave(e.target.value)} /></label>
      {before.length > 0 && (
        <section className="asked" aria-label="Asked before">
          <h3>Asked before</h3>
          <TitleRows kind="one" label="Asked before" chosen={[ask]} onTap={setAsk} rows={before.map((p) => ({
            id: p.text,
            name: p.text,
            after: <button className="icon" aria-label={`Forget ${p.text}`} onClick={() => run(backend.removeItems('recipePrompts', [p.id]))}>×</button>,
          }))} />
        </section>
      )}
    </Sheet>
  );
}
