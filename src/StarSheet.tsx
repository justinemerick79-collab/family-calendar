import { useState } from 'react';
import { choreWeek, type ChoreRecord } from './chores';
import { addDays, format, type Day } from './dates';
import { StarIcon } from './Icons';
import type { Person } from './lists';
import { Sheet } from './Sheet';
import { newItemId } from './lists';
import { balanceOf, goalFor, goalId, HOUSEHOLD, householdBalance, MAX_BONUS, MAX_PRICE, partsOf, prizesOf, starLines, starsByDay, weekTotal, type Bonuses, type BookEntry, type Goal, type Prize, type Reward, type SpendFrom } from './stars';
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
  /** The rewards to save for and the picks, or undefined until both are known. */
  prizes: { list: Prize[]; saving: Record<string, string> } | undefined;
  onPrize: (prize: Prize) => void;
  /** Who saves (the child, or the household) and for which prize. '' = for none. */
  onSaveFor: (who: string, prize: string) => void;
}

/** A child's stars. Only phones and laptops can change them, because children use the wall. That hides it; it is not a lock. */
export function StarSheet({ child, records, goals, today, onClose, onRecord, onRemove, onPause, bonuses, onBonuses, stars, onSpend, onUnspend, prizes, onPrize, onSaveFor }: Props) {
  const week = choreWeek(today);
  const lastWeek = addDays(week, -7);
  const goal = goalFor(goals, child.id, week);
  const next = goals.find((g) => g.id === goalId(child.id, addDays(week, 7)));
  const [open, setOpen] = useState<'spend' | 'bonus' | 'numbers' | null>(null);
  // The reward in the form: one from the list, or a new one.
  const [editing, setEditing] = useState<Prize | 'new' | null>(null);
  const parent = !isWall();
  const pause = (paused: boolean) =>
    onPause([{ stars: 0, reward: '', ...goal, id: goalId(child.id, week), personId: child.id, from: week, paused }, ...(next ? [{ ...next, paused }] : [])]);
  const together = stars?.spendFrom === 'household';
  const balance = stars && (together ? householdBalance(stars.book, stars.children) : balanceOf(stars.book, child.id));
  const who = together ? HOUSEHOLD : child.id;
  const spend = (n: number, text: string, prize?: string) => {
    if (!stars) return;
    const parts = together ? partsOf(n, Object.fromEntries(stars.children.map((id) => [id, balanceOf(stars.book, id)]))) : { [child.id]: n };
    if (parts) onSpend({ id: crypto.randomUUID(), kind: 'spent', stars: n, text, day: today, from: who, parts, at: Date.now(), ...(prize && { prize }) });
  };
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
          {prizes && stars && (prizes.list.length > 0 || parent) && (
            <>
              <h3>Rewards</h3>
              {prizes.list.length === 0 && <p className="quiet">Add a reward to save for.</p>}
              <ul className="star-lines">
                {prizesOf(prizes.list).map((prize) => {
                  const picked = prizes.saving[who] === prize.id;
                  return (
                    <li key={prize.id} className={picked ? 'picked' : ''}>
                      <span>{prize.text}<small>{starCount(prize.stars)}{picked && ' · Saving for this'}</small></span>
                      {parent && <button aria-label={`Change ${prize.text}`} onClick={() => setEditing(prize)}>Change</button>}
                      {/* A pick spends nothing, so a child may do it on the wall (owner, 2026-12-31). The family reward is a parent's choice. */}
                      {!picked && (parent || !together) && <button aria-label={`Save for this: ${prize.text}`} onClick={() => onSaveFor(who, prize.id)}>Save for this</button>}
                      {picked && parent && (balance ?? 0) >= prize.stars && <button className="primary" aria-label={`Give reward: ${prize.text}`} onClick={() => { spend(prize.stars, prize.text, prize.id); onSaveFor(who, ''); }}>Give reward</button>}
                    </li>
                  );
                })}
              </ul>
              {parent && <div className="row"><button aria-expanded={editing === 'new'} onClick={() => setEditing(editing === 'new' ? null : 'new')}>+ Add reward</button></div>}
              {editing && (
                <PrizeForm
                  key={editing === 'new' ? 'new' : editing.id}
                  prize={editing === 'new' ? null : editing}
                  onSave={(prize) => { onPrize(prize); setEditing(null); }}
                />
              )}
            </>
          )}
          {rewards.length > 0 && (
            <>
              <h3>Rewards given</h3>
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
          onSpend={(n, text) => { spend(n, text); setOpen(null); }}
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

/** A new reward, or a change of one. A removed reward is only marked. */
function PrizeForm({ prize, onSave }: { prize: Prize | null; onSave: (prize: Prize) => void }) {
  const [text, setText] = useState(prize?.text ?? '');
  const [typed, setTyped] = useState(prize ? String(prize.stars) : '');
  const stars = /^\d{1,3}$/.test(typed) ? Number(typed) : 0;
  const save = (removed: boolean) => onSave({ id: prize?.id ?? newItemId(), createdAt: prize?.createdAt ?? Date.now(), text: text.trim(), stars, removed });
  return (
    <div className="star-form" ref={bringIntoView}>
      <label className="field">Reward<input value={text} maxLength={40} onChange={(e) => setText(e.target.value)} /></label>
      <label className="field">Stars<input inputMode="numeric" value={typed} maxLength={3} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))} /></label>
      <div className="row">
        <button className="primary" disabled={!text.trim() || stars < 1 || stars > MAX_PRICE} onClick={() => save(false)}>Save reward</button>
        {prize && <button className="danger" onClick={() => onSave({ ...prize, removed: true })}>Remove reward</button>}
      </div>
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
