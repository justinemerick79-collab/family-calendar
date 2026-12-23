import { useState } from 'react';
import { format, longDay, type Day } from './dates';
import { byName, dinnerName, FIXED_CHOICES, matching, planDays, readLink, sameName, type Meal } from './dinners';
import { Sheet } from './Sheet';
import type { Dinners } from './useDinners';
import { isWall } from './wall';

const shortDay = (day: Day) => format(day, { weekday: 'short', month: 'short', day: 'numeric' });

/** What is for dinner on one day, in "Today" and on the day's sheet. Without `onOpen` it is only text, and a past day with no dinner has none. */
export function DinnerLine({ day, plan, onOpen }: { day: Day; plan: Dinners; onOpen?: (() => void) | undefined }) {
  const dinner = plan.dinners?.get(day);
  const words = dinner ? <>Dinner: <b>{dinnerName(dinner, plan.meals)}</b></> : plan.dinners ? 'Dinner: not planned' : 'Dinner';
  if (onOpen) return <button className="dinner-line" disabled={!plan.dinners} onClick={onOpen}>{words}</button>;
  return dinner ? <p className="dinner-line">{words}</p> : null;
}

/** Two weeks of dinners, today first. */
export function DinnerPlan({ plan, today, onDay }: { plan: Dinners; today: Day; onDay: (day: Day) => void }) {
  return (
    <section className="dinner-days" aria-label="Dinners">
      {planDays(today).map((day) => {
        const dinner = plan.dinners?.get(day);
        return (
          <button key={day} className={day === today ? 'today' : ''} disabled={!plan.dinners} onClick={() => onDay(day)}>
            <span>{day === today ? 'Today' : shortDay(day)}</span>
            {dinner ? <b>{dinnerName(dinner, plan.meals)}</b> : <span>{plan.dinners && 'Not planned'}</span>}
          </button>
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

/** Chooses, moves or clears the dinner of one day. */
export function DinnerSheet({ day, today, plan, onClose, onClear }: { day: Day; today: Day; plan: Dinners; onClose: () => void; onClear: () => void }) {
  const [typed, setTyped] = useState('');
  const [moving, setMoving] = useState(false);
  const dinner = plan.dinners?.get(day);
  const name = dinner && dinnerName(dinner, plan.meals);
  const choose = (choice: string) => {
    plan.choose(day, choice);
    onClose();
  };
  if (dinner && moving) {
    return (
      <Sheet title={`Move ${name}`} onClose={onClose} action={<button onClick={() => setMoving(false)}>Back</button>}>
        <div className="cards">
          {planDays(today).filter((d) => d !== day).map((d) => {
            const other = plan.dinners?.get(d);
            return (
              <button key={d} className="chore-line" onClick={() => { plan.move(day, d); onClose(); }}>
                {d === today ? 'Today' : longDay(d)}
                {other && <small>Swaps with {dinnerName(other, plan.meals)}</small>}
              </button>
            );
          })}
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title={`Dinner, ${day === today ? 'today' : shortDay(day)}`} onClose={onClose}>
      {dinner && (
        <>
          <p className="detail"><b>{name}</b></p>
          <div className="row">
            <RecipeLink link={plan.meals.find((m) => m.id === dinner.mealId)?.link} />
            <button onClick={() => setMoving(true)}>Move</button>
            <button onClick={() => { onClear(); onClose(); }}>Clear</button>
          </div>
        </>
      )}
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) choose(typed);
        }}
      >
        <input aria-label="What is for dinner?" placeholder="What is for dinner?" maxLength={60} autoComplete="off" enterKeyHint="done" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className="primary" disabled={!typed.trim()}>Add</button>
      </form>
      <div className="options" role="group" aria-label="Choices">
        {[...FIXED_CHOICES, ...matching(plan.meals, typed).map((m) => m.name)].map((choice) => (
          <button key={choice} aria-pressed={choice === name} onClick={() => choose(choice)}>{choice}</button>
        ))}
      </div>
    </Sheet>
  );
}

/** Every saved meal. A tap opens it, to change or remove it. */
export function AllMeals({ plan, onClose }: { plan: Dinners; onClose: () => void }) {
  const [editing, setEditing] = useState<Meal | null>(null);
  const [showRemoved, setShowRemoved] = useState(false);
  const kept = plan.meals.filter((m) => !m.removed).sort(byName);
  const removed = plan.meals.filter((m) => m.removed).sort(byName);
  const rows = (meals: Meal[]) => <div className="options">{meals.map((m) => <button key={m.id} onClick={() => setEditing(m)}>{m.name}{m.removed && ' (removed)'}</button>)}</div>;
  return (
    <Sheet title="All meals" onClose={onClose}>
      {kept.length ? rows(kept) : <p className="quiet">No meals yet.</p>}
      {removed.length > 0 && (showRemoved ? rows(removed) : <div className="row"><button onClick={() => setShowRemoved(true)}>Show removed</button></div>)}
      {editing && (
        <MealSheet
          meal={editing}
          others={plan.meals.filter((m) => m.id !== editing.id)}
          onClose={() => setEditing(null)}
          onChange={(change) => {
            plan.changeMeal(editing.id, change);
            setEditing(null);
          }}
        />
      )}
    </Sheet>
  );
}

function MealSheet({ meal, others, onClose, onChange }: { meal: Meal; others: Meal[]; onClose: () => void; onChange: (change: Partial<Omit<Meal, 'id'>>) => void }) {
  const [name, setName] = useState(meal.name);
  const [link, setLink] = useState(meal.link);
  const [problem, setProblem] = useState('');
  const save = () => {
    const page = readLink(link);
    if ([...others.map((m) => m.name), ...FIXED_CHOICES].some((n) => sameName(n, name))) setProblem('There is already a meal with this name.');
    else if (page === null) setProblem('Use a link that starts with https.');
    else onChange({ name: name.trim(), link: page });
  };
  return (
    <Sheet title={meal.name} onClose={onClose} action={<button className="primary" disabled={!name.trim()} onClick={save}>Save</button>}>
      {problem && <p className="banner" role="alert">{problem}</p>}
      <label className="field">Meal<input value={name} maxLength={60} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
      <label className="field">Recipe link (can be empty)<input inputMode="url" autoCapitalize="none" value={link} maxLength={2000} autoComplete="off" onChange={(e) => setLink(e.target.value)} /></label>
      <div className="row">
        <RecipeLink link={meal.link} />
        {meal.removed
          ? <button onClick={() => onChange({ removed: false })}>Bring back</button>
          : !isWall() && <button className="danger" onClick={() => onChange({ removed: true })}>Remove meal</button>}
      </div>
    </Sheet>
  );
}
