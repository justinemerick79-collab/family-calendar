import { Fragment, useEffect } from 'react';
import type { Place } from './cooking';
import { siteOf } from './dinners';
import type { Recipe } from './lists';
import { TimerButton } from './Timer';
import { leftOf, startTimer, stopTimer, useTimers } from './timers';

/** One recipe on one screen: the ingredients, then all steps. Each step can have its own timer, next to its words. */
export function CookView({ name, recipe, place, onPlace, onTimer, onClose }: { name: string; recipe: Recipe | undefined; place: Place; onPlace: (place: Place) => void; onTimer: (id: string) => void; onClose: () => void }) {
  const { timers, now } = useTimers();
  useScreenOn();
  return (
    <main className="calendar cook">
      <header className="toolbar">
        <h1>{name}</h1>
        {recipe && <span className="quiet">{[recipe.link && `From ${siteOf(recipe.link)}`, !recipe.checkedAt && 'Not checked'].filter(Boolean).join('. ')}</span>}
        <button onClick={onClose}>Close</button>
      </header>
      {recipe ? (
        <div className="cook-body">
          <section className="cook-list" aria-label="Ingredients" tabIndex={0}>
            <h2>Ingredients{recipe.servings && <small>{/^\d/.test(recipe.servings) ? `Serves ${recipe.servings.replace(/ servings?$/i, '')}` : recipe.servings}</small>}</h2>
            <ul>
              {recipe.ingredients.map((item, i) => {
                const ready = place.ready.includes(i);
                return (
                  <Fragment key={i}>
                    {item.group && item.group !== recipe.ingredients[i - 1]?.group && <li><h3>{item.group}</h3></li>}
                    <li>
                      <button className="check" role="checkbox" aria-checked={ready} onClick={() => onPlace({ ...place, ready: ready ? place.ready.filter((n) => n !== i) : [...place.ready, i] })}>
                        <span className="box" aria-hidden="true">{ready && '✓'}</span>
                        <span className="text">{item.line}</span>
                      </button>
                    </li>
                  </Fragment>
                );
              })}
            </ul>
          </section>
          <section className="cook-steps" aria-label="Steps" tabIndex={0}>
            <h2>Steps</h2>
            <ol>
              {recipe.steps.map(({ text, minutes }, i) => {
                // With its words in the ID, a timer never moves to another step when someone changes the recipe.
                const id = `${place.mealId}:${i}:${text}`;
                const timer = timers.find((t) => t.id === id);
                return (
                  <li key={i}>
                    <b className="cook-number">{i + 1}</b>
                    <p>{text}</p>
                    {timer
                      ? leftOf(timer, now) > 0
                        ? <TimerButton timer={timer} now={now} className="timer-step" onOpen={onTimer} />
                        : <div className="cook-up"><b className="overdue">Time is up</b><button onClick={() => stopTimer(id)}>Clear</button></div>
                      : minutes && <button className="cook-start" onClick={() => startTimer(minutes, { id, name: `${name}, step ${i + 1}`, step: true })}>Start {minutes < 1 ? `${Math.round(minutes * 60)} sec` : `${minutes} min`} timer</button>}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      ) : <p className="quiet">This recipe is not on this device yet.</p>}
    </main>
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
