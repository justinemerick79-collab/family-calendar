import { Fragment, useEffect, useState } from 'react';
import type { Place } from './cooking';
import { siteOf } from './dinners';
import type { Recipe } from './lists';
import { digits, startTimer, timerLeft } from './Timer';
import { useWide } from './useWide';

/** One recipe, one large step at a time. A wide screen keeps the ingredients next to it. A phone shows them first. */
export function CookView({ name, recipe, place, onPlace, onClose }: { name: string; recipe: Recipe | undefined; place: Place; onPlace: (place: Place) => void; onClose: () => void }) {
  const wide = useWide();
  const [replacing, setReplacing] = useState<number | null>(null);
  useScreenOn();
  const count = recipe?.steps.length ?? 0;
  const first = wide ? 1 : 0;
  // The recipe can change on the other phone, so the step can be past its end.
  const at = Math.min(count, Math.max(first, place.step));
  const step = recipe?.steps[at - 1];
  const go = (next: number) => {
    setReplacing(null);
    onPlace({ ...place, step: next });
  };
  const start = (minutes: number) => {
    const left = timerLeft();
    if (left && replacing === null) return setReplacing(left);
    setReplacing(null);
    startTimer(minutes);
  };
  return (
    <main className="calendar cook">
      <header className="toolbar">
        <h1>{name}</h1>
        {recipe && <span className="quiet">{[recipe.link && `From ${siteOf(recipe.link)}`, !recipe.checkedAt && 'Not checked'].filter(Boolean).join('. ')}</span>}
        <button onClick={onClose}>Close</button>
      </header>
      {recipe ? (
        <div className="cook-body">
          {(wide || at === 0) && (
            <section className="cook-list" aria-label="Ingredients">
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
          )}
          <section className="cook-step" aria-label="Step">
            <div className="cook-nav">
              <button disabled={at <= first} onClick={() => go(at - 1)}>Back</button>
              <b aria-live="polite">{at === 0 ? `${count} steps` : `Step ${at} of ${count}`}</b>
              <button className="primary" onClick={at === count ? onClose : () => go(at + 1)}>{at === count ? 'Done' : 'Next'}</button>
            </div>
            {step && <p className="cook-text">{step.text}</p>}
            {/* "Keep it" comes first, so that a double tap on Start replaces nothing. */}
            {step?.minutes && (replacing === null
              ? <div className="row"><button onClick={() => start(step.minutes!)}>Start {step.minutes < 1 ? `${Math.round(step.minutes * 60)} sec` : `${step.minutes} min`} timer</button></div>
              : <div className="row cook-ask" role="alert"><b>Replace the timer with {digits(replacing)} left?</b><button onClick={() => setReplacing(null)}>Keep it</button><button className="primary" onClick={() => start(step.minutes!)}>Replace</button></div>)}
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
