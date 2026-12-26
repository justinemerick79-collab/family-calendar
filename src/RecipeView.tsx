import { useEffect, useMemo, useRef, useState } from 'react';
import { nextOpen, readDone, saveDone } from './cooking';
import type { Day } from './dates';
import { ingredientFinder } from './ingredients';
import type { Recipe } from './lists';
import { TimerButton } from './Timer';
import { leftOf, startTimer, stopTimer, useTimers } from './timers';

/** The recipe of one dinner: its steps, or its ingredients. Each step can be ticked, and can have its own timer below its words. */
export function RecipeView({ name, recipe, day, onTimer }: { name: string; recipe: Recipe; day: Day; onTimer: (id: string) => void }) {
  const [tab, setTab] = useState<'steps' | 'ingredients'>('steps');
  useScreenOn();
  return (
    <>
      <div className="recipe-tabs">
        <div className="group segmented" role="group" aria-label="Recipe">
          <button aria-pressed={tab === 'steps'} onClick={() => setTab('steps')}>Instructions</button>
          <button aria-pressed={tab === 'ingredients'} onClick={() => setTab('ingredients')}>Ingredients</button>
        </div>
      </div>
      {tab === 'steps' ? <Steps name={name} recipe={recipe} day={day} onTimer={onTimer} /> : <Ingredients recipe={recipe} />}
    </>
  );
}

function Ingredients({ recipe }: { recipe: Recipe }) {
  return (
    <section className="ingredients" aria-label="Ingredients">
      {recipe.servings && <p className="quiet">{/^\d/.test(recipe.servings) ? `Serves ${recipe.servings.replace(/ servings?$/i, '')}` : recipe.servings}</p>}
      {recipe.ingredients.length === 0 && <p className="quiet">No ingredients.</p>}
      <ul>
        {recipe.ingredients.map((item, i) => (
          <li key={i}>
            {item.group && item.group !== recipe.ingredients[i - 1]?.group && <h3>{item.group}</h3>}
            <p>{item.line}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Steps({ name, recipe, day, onTimer }: { name: string; recipe: Recipe; day: Day; onTimer: (id: string) => void }) {
  const { timers, now } = useTimers();
  const [done, setDone] = useState(() => readDone(day, recipe.id));
  const list = useRef<HTMLOListElement>(null);
  const steps = useMemo(() => {
    const find = ingredientFinder(recipe.ingredients);
    return recipe.steps.map((step) => ({ ...step, parts: find(step.text) }));
  }, [recipe]);
  const tick = (i: number) => {
    const isDone = done.includes(i);
    const next = isDone ? done.filter((n) => n !== i) : [...done, i];
    setDone(next);
    saveDone(day, recipe.id, next);
    const open = isDone ? undefined : nextOpen(next, i, steps.length);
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
          <li key={i}>
            <button className="check" role="checkbox" aria-checked={isDone} onClick={() => tick(i)}>
              <span className="box" aria-hidden="true">{isDone && '✓'}</span>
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
