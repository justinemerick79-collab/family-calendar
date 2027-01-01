import { useState } from 'react';
import { choreWeek, type ChoreRecord } from './chores';
import { addDays, format, type Day } from './dates';
import { StarIcon } from './Icons';
import type { Person } from './lists';
import { Sheet } from './Sheet';
import { balanceOf, goalFor, goalId, HOUSEHOLD, householdBalance, MAX_BONUS, partsOf, starLines, starsByDay, weekTotal, type Bonuses, type BookEntry, type Goal, type Reward, type SpendFrom } from './stars';
import { isWall } from './wall';

export const starCount = (n: number) => `${n} star${n === 1 ? '' : 's'}`;

/** The row under a child's name. It opens the sheet. */
export function StarRow({ child, records, goals, today, onOpen }: { child: Person; records: ChoreRecord[]; goals: Goal[]; today: Day; onOpen: () => void }) {
  const week = choreWeek(today);
  if (goalFor(goals, child.id, week)?.paused) return isWall() ? null : <button className="star-row" onClick={onOpen}>Stars are paused</button>;
  const total = weekTotal(records, child.id, week);
  return (
    <button className="star-row" data-stars={child.id} onClick={onOpen}>
      <span className="sr-only">Stars: </span>
      {/* A new key starts the short growth again. */}
      <StarIcon /><b key={total}>{starCount(total)}</b><span>this week</span>
    </button>
  );
}

interface Props {
  child: Person;
  records: ChoreRecord[];
  goals: Goal[];
  today: Day;
  onClose: () => void;
  onRecord: (record: ChoreRecord) => void;
  onRemove: (record: ChoreRecord) => void;
  onPause: (goals: Goal[]) => void;
  /** Undefined until the numbers are known. */
  bonuses: Bonuses | undefined;
  onBonuses: (bonuses: Bonuses) => void;
  /** The book and who spends, or undefined until both are known. `children` are all children of the household. */
  stars: { book: BookEntry[]; spendFrom: SpendFrom; children: string[] } | undefined;
  onSpend: (reward: Reward) => void;
  onUnspend: (reward: Reward) => void;
}

/** A child's stars. Only phones and laptops can change them, because children use the wall. That hides it; it is not a lock. */
export function StarSheet({ child, records, goals, today, onClose, onRecord, onRemove, onPause, bonuses, onBonuses, stars, onSpend, onUnspend }: Props) {
  const week = choreWeek(today);
  const lastWeek = addDays(week, -7);
  const goal = goalFor(goals, child.id, week);
  const next = goals.find((g) => g.id === goalId(child.id, addDays(week, 7)));
  const [open, setOpen] = useState<'spend' | 'bonus' | 'numbers' | null>(null);
  const parent = !isWall();
  const pause = (paused: boolean) =>
    onPause([{ stars: 0, reward: '', ...goal, id: goalId(child.id, week), personId: child.id, from: week, paused }, ...(next ? [{ ...next, paused }] : [])]);
  const together = stars?.spendFrom === 'household';
  const balance = stars && (together ? householdBalance(stars.book, stars.children) : balanceOf(stars.book, child.id));
  // The rewards that took stars of this child, newest first.
  const rewards = (stars?.book ?? []).filter((e): e is Reward => e.kind === 'spent' && (e.parts[child.id] ?? 0) > 0).sort((a, b) => b.at - a.at);
  const lines = (of: Day) => {
    const list = starLines(records, child.id, of);
    return list.length > 0 && (
      <ul className="star-lines">
        {list.map((r) => (
          <li key={r.id}>
            <span>{r.text}<small>{format(r.doneOn, { weekday: 'long' })} · {starCount(r.stars ?? 0)}{r.state === 'bonus' && ' · Bonus'}</small></span>
            {parent && <button aria-label={`Remove ${r.text}`} onClick={() => onRemove(r)}>Remove</button>}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <Sheet kind={parent ? 'panel' : 'card'} title={`${child.name}: stars`} onClose={onClose}>
      {goal?.paused ? <p>Stars are paused. Tasks still work.</p> : (
        <>
          <div className="star-totals">
            <p className="star-total"><StarIcon /><span>This week: </span><b>{weekTotal(records, child.id, week)}</b></p>
            {balance !== undefined && <p className="star-total"><StarIcon /><span>{together ? 'Family stars: ' : 'Saved: '}</span><b>{balance}</b></p>}
          </div>
          <ol className="star-week">
            {starsByDay(records, child.id, week).map(({ day, stars: n }) => (
              <li key={day} className={`${day === today ? 'today' : ''}${n > 0 ? ' got' : ''}`} aria-label={`${format(day, { weekday: 'long' })}: ${day > today ? 'not yet' : starCount(n)}`}>
                <span>{format(day, { weekday: 'narrow' })}</span>
                <StarIcon />
                <b>{day > today ? '' : n}</b>
              </li>
            ))}
          </ol>
          {lines(week)}
          <p className="quiet">Last week: {starCount(weekTotal(records, child.id, lastWeek))}. They can be spent from Monday on.</p>
          {lines(lastWeek)}
          {rewards.length > 0 && (
            <>
              <h3>Rewards</h3>
              <ul className="star-lines">
                {rewards.map((r) => (
                  <li key={r.id}>
                    <span>{r.text}<small>{format(r.day, { month: 'short', day: 'numeric' })} · {starCount(r.stars)}{r.from === HOUSEHOLD && ' · Family'}</small></span>
                    {parent && <button aria-label={`Remove ${r.text}`} onClick={() => onUnspend(r)}>Remove</button>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {parent && (
        <div className="row">
          {!goal?.paused && stars && <button aria-expanded={open === 'spend'} onClick={() => setOpen(open === 'spend' ? null : 'spend')}>Spend stars</button>}
          {!goal?.paused && <button aria-expanded={open === 'bonus'} onClick={() => setOpen(open === 'bonus' ? null : 'bonus')}>Give extra stars</button>}
          {!goal?.paused && bonuses && <button aria-expanded={open === 'numbers'} onClick={() => setOpen(open === 'numbers' ? null : 'numbers')}>Bonuses</button>}
          <button onClick={() => { pause(!goal?.paused); setOpen(null); }}>{goal?.paused ? 'Start stars again' : 'Pause stars'}</button>
        </div>
      )}
      {open === 'spend' && stars && (
        <SpendForm
          balance={balance ?? 0}
          onSpend={(n, text) => {
            const parts = together ? partsOf(n, Object.fromEntries(stars.children.map((id) => [id, balanceOf(stars.book, id)]))) : { [child.id]: n };
            if (parts) onSpend({ id: crypto.randomUUID(), kind: 'spent', stars: n, text, day: today, from: together ? HOUSEHOLD : child.id, parts, at: Date.now() });
            setOpen(null);
          }}
        />
      )}
      {open === 'bonus' && (
        <BonusForm onAdd={(text, n) => {
          onRecord({ id: crypto.randomUUID(), choreId: '', person: child.id, by: [child.id], due: today, doneOn: today, state: 'bonus', stars: n, text, at: Date.now() });
          setOpen(null);
        }} />
      )}
      {open === 'numbers' && bonuses && (
        <div className="star-form" ref={bringIntoView}>
          <Stepper label="Bonus for all chores at chore time" value={bonuses.allDone ?? 0} min={0} max={MAX_BONUS} onChange={(allDone) => onBonuses({ ...bonuses, allDone })} />
          <Stepper label="Bonus for all daily tasks in a week" value={bonuses.weekBonus ?? 0} min={0} max={MAX_BONUS} onChange={(weekBonus) => onBonuses({ ...bonuses, weekBonus })} />
        </div>
      )}
    </Sheet>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>{label}
      <div className="stepper">
        <button className="icon" aria-label="One star less" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
        <output>{value}</output>
        <button className="icon" aria-label="One star more" disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  );
}

/** A form opens under the buttons, which can be below the visible part of the sheet. */
const bringIntoView = (form: HTMLElement | null) => form?.scrollIntoView({ block: 'nearest' });

function SpendForm({ balance, onSpend }: { balance: number; onSpend: (stars: number, text: string) => void }) {
  const [typed, setTyped] = useState('');
  const [text, setText] = useState('');
  const stars = /^\d{1,5}$/.test(typed) ? Number(typed) : 0;
  const tooMany = stars > balance;
  return (
    <div className="star-form" ref={bringIntoView}>
      <label className="field">Stars<input inputMode="numeric" value={typed} maxLength={5} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))} /></label>
      {(tooMany || balance === 0) && <p className="banner" role="alert">{balance === 0 ? 'No stars to spend yet.' : `Only ${starCount(balance)} to spend`}</p>}
      <label className="field">What for?<input value={text} maxLength={60} onChange={(e) => setText(e.target.value)} /></label>
      <div className="row"><button className="primary" disabled={stars < 1 || tooMany || !text.trim()} onClick={() => onSpend(stars, text.trim())}>Spend {stars > 0 ? starCount(stars) : 'stars'}</button></div>
    </div>
  );
}

function BonusForm({ onAdd }: { onAdd: (text: string, stars: number) => void }) {
  const [text, setText] = useState('');
  const [stars, setStars] = useState(1);
  return (
    <div className="star-form" ref={bringIntoView}>
      <label className="field">What for?<input value={text} maxLength={60} onChange={(e) => setText(e.target.value)} /></label>
      <Stepper label="Stars" value={stars} min={1} max={MAX_BONUS} onChange={setStars} />
      <div className="row"><button className="primary" disabled={!text.trim()} onClick={() => onAdd(text.trim(), stars)}>Give {starCount(stars)}</button></div>
    </div>
  );
}
