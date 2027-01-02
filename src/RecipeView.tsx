import { servesText } from './recipes';
import { useEffect, useMemo, useRef, useState } from 'react';
import { nextOpen, readTicks, saveTicks, type Ticks } from './cooking';
import type { Day } from './dates';
import { ingredientFinder } from './ingredients';
import type { Recipe } from './lists';
import { TimerButton } from './Timer';
import { leftOf, startTimer, stopTimer, useTimers } from './timers';

/** A recipe to cook from, on one page everywhere (owner, 2027-01-01): the ingredients, then the steps.
 * A panel is too narrow for two columns at the size that a person reads from the stove (tried 2027-01-01).
 * A tick is never needed: with none, every step looks the same and the page reads like paper. After a tick, a finished step fades and the next one has a frame. */
export function RecipeView({ name, recipe, day, onTimer }: { name: string; recipe: Recipe; day: Day; onTimer: (id: string) => void }) {
  const [ticks, setTicks] = useState(() => readTicks(day, recipe.id));
  useScreenOn();
  const change = (next: Ticks) => {
    setTicks(next);
    saveTicks(day, recipe.id, next);
  };
  const open = recipe.steps.findIndex((_, i) => !ticks.done.includes(i));
  return (
    <div className="recipe">
      <Ingredients recipe={recipe} got={ticks.got} onGot={(got) => change({ ...ticks, got })} />
      <section aria-label="Instructions">
        <h3 className="recipe-title">Instructions{ticks.done.length > 0 && <small>{open < 0 ? 'All done' : `Step ${open + 1} of ${recipe.steps.length}`}</small>}</h3>
        <Steps name={name} recipe={recipe} done={ticks.done} next={ticks.done.length > 0 ? open : -1} onDone={(done) => change({ ...ticks, done })} onTimer={onTimer} />
      </section>
    </div>
  );
}

const flip = (list: number[], i: number) => (list.includes(i) ? list.filter((n) => n !== i) : [...list, i]);

/** The amount stands in its own column, so that the eye finds it from the stove. */
function parts({ line, amount }: Recipe['ingredients'][number]): [string, string] {
  return amount && line.startsWith(amount) && line.length > amount.length ? [amount, line.slice(amount.length).trim()] : ['', line];
}

/** A tick says that an ingredient is on the counter. */
function Ingredients({ recipe, got, onGot }: { recipe: Recipe; got: number[]; onGot: (got: number[]) => void }) {
  return (
    <section className="ingredients" aria-label="Ingredients">
      <h3 className="recipe-title">Ingredients<small>{got.length > 0 ? `${got.length} of ${recipe.ingredients.length} ready` : servesText(recipe.servings)}</small></h3>
      {recipe.ingredients.length === 0 && <p className="quiet">No ingredients.</p>}
      <ul>
        {recipe.ingredients.map((item, i) => (
          <li key={i}>
            {item.group && item.group !== recipe.ingredients[i - 1]?.group && <h4>{item.group}</h4>}
            <button role="checkbox" aria-checked={got.includes(i)} onClick={() => onGot(flip(got, i))}>
              <i className="sign" aria-hidden="true" /><b>{parts(item)[0]}</b>{' '}<span>{parts(item)[1]}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Steps({ name, recipe, done, next, onDone, onTimer }: { name: string; recipe: Recipe; done: number[]; next: number; onDone: (done: number[]) => void; onTimer: (id: string) => void }) {
  const { timers, now } = useTimers();
  const list = useRef<HTMLOListElement>(null);
  const steps = useMemo(() => {
    const find = ingredientFinder(recipe.ingredients);
    return recipe.steps.map((step) => ({ ...step, parts: find(step.text) }));
  }, [recipe]);
  const tick = (i: number) => {
    const after = flip(done, i);
    onDone(after);
    const open = done.includes(i) ? undefined : nextOpen(after, i, steps.length);
    if (open !== undefined) list.current?.children[open]?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return (
    <ol className="steps" aria-label="Instructions" ref={list}>
      {steps.map(({ text, minutes, parts }, i) => {
        // With its words in the ID, a timer never moves to another step when someone changes the recipe.
        const id = `${recipe.id}:${i}:${text}`;
        const timer = timers.find((t) => t.id === id);
        const isDone = done.includes(i);
        return (
          <li key={i} className={i === next ? 'next' : undefined}>
            <button className="check" role="checkbox" aria-checked={isDone} onClick={() => tick(i)}>
              <span className="box" aria-hidden="true">{isDone ? '✓' : i + 1}</span>
              <span className="text">{parts.map((part, n) => (part.bold ? <b key={n}>{part.text}</b> : part.text))}</span>
            </button>
            {timer
              ? leftOf(timer, now) > 0
                ? <TimerButton timer={timer} now={now} className="timer-step" onOpen={onTimer} />
                : <div className="step-up"><b className="overdue">Time is up</b><button onClick={() => stopTimer(id)}>Clear</button></div>
              : minutes && <button className="step-start" onClick={() => startTimer(minutes, { id, name: `${name}, step ${i + 1}`, step: true })}>Start {minutes < 1 ? `${Math.round(minutes * 60)} sec` : `${minutes} min`} timer</button>}
          </li>
        );
      })}
    </ol>
  );
}

/** A phone would turn its screen off in the middle of a step. */
function useScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let closed = false;
    const keepOn = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (closed) void lock.release();
      } catch {
        // Not possible on this device, or the battery is low.
      }
    };
    void keepOn();
    // The browser lets go each time that the page is hidden.
    document.addEventListener('visibilitychange', keepOn);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', keepOn);
      void lock?.release();
    };
  }, []);
}
