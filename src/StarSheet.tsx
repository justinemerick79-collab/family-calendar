import { useState, type CSSProperties } from 'react';
import { choreWeek, type ChoreRecord } from './chores';
import { addDays, format, type Day } from './dates';
import { StarIcon } from './Icons';
import type { Person } from './lists';
import { Sheet } from './Sheet';
import { goalFor, goalId, MAX_BONUS, rewardId, rewardOwed, starLines, starsByDay, weekTotal, type Bonuses, type Goal } from './stars';
import { isWall } from './wall';

export const starCount = (n: number) => `${n} star${n === 1 ? '' : 's'}`;
const progress = (total: number, goal: Goal | undefined) => (goal?.stars ? `${total} of ${starCount(goal.stars)}` : starCount(total));

function Progress({ total, goal }: { total: number; goal: Goal | undefined }) {
  const reached = goal !== undefined && goal.stars > 0 && total >= goal.stars;
  const label = goal?.reward ? (reached ? `Earned: ${goal.reward}` : `${goal.reward}: `) : reached ? 'All stars earned' : '';
  // A new key starts the short growth again.
  return <><StarIcon />{label && <span>{label}</span>}<b key={total}>{progress(total, goal)}</b></>;
}

/** The row under a child's name. It opens the sheet. */
export function StarRow({ child, records, goals, today, onOpen }: { child: Person; records: ChoreRecord[]; goals: Goal[]; today: Day; onOpen: () => void }) {
  const week = choreWeek(today);
  const goal = goalFor(goals, child.id, week);
  if (goal?.paused) return isWall() ? null : <button className="star-row" onClick={onOpen}>Stars are paused</button>;
  const total = weekTotal(records, child.id, week);
  const done = goal?.stars ? Math.min(100, (100 * total) / goal.stars) : 0;
  return (
    <button className="star-row meter" style={{ '--done': `${done}%` } as CSSProperties} onClick={onOpen}>
      <span className="sr-only">Stars: </span>
      <Progress total={total} goal={goal} />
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
  /** `drop` = goals that this one replaces. */
  onGoals: (save: Goal[], drop?: string[]) => void;
  /** Undefined until the numbers are known. */
  bonuses: Bonuses | undefined;
  onBonuses: (bonuses: Bonuses) => void;
}

/** A child's week. Only phones and laptops can change it, because children use the wall. That hides it; it is not a lock. */
export function StarSheet({ child, records, goals, today, onClose, onRecord, onRemove, onGoals, bonuses, onBonuses }: Props) {
  const week = choreWeek(today);
  const nextWeek = addDays(week, 7);
  const lastWeek = addDays(week, -7);
  const goal = goalFor(goals, child.id, week);
  const next = goals.find((g) => g.id === goalId(child.id, nextWeek));
  const lines = starLines(records, child.id, week);
  const total = weekTotal(records, child.id, week);
  const given = records.find((r) => r.id === rewardId(child.id, week));
  const canGive = Boolean(given ?? rewardOwed(records, goals, child.id, week));
  const [open, setOpen] = useState<'goal' | 'bonus' | 'numbers' | null>(null);
  const parent = !isWall();
  const pause = (paused: boolean) =>
    onGoals([{ stars: 0, reward: '', ...goal, id: goalId(child.id, week), personId: child.id, from: week, paused }, ...(next ? [{ ...next, paused }] : [])]);

  return (
    <Sheet kind={parent ? 'panel' : 'card'} title={`${child.name}: stars`} onClose={onClose}>
      {goal?.paused ? <p>Stars are paused. Tasks still work.</p> : (
        <>
          <p className="star-total"><Progress total={total} goal={goal} /></p>
          {parent && canGive && (
            <div className="row">
              <button aria-pressed={Boolean(given)} onClick={() => (given ? onRemove(given) : onRecord(rewardRecord(child, goal!, week, today)))}>Reward given</button>
            </div>
          )}
          <ol className="star-week">
            {starsByDay(records, child.id, week).map(({ day, stars }) => (
              <li key={day} className={day === today ? 'today' : ''} aria-label={`${format(day, { weekday: 'long' })}: ${day > today ? 'not yet' : starCount(stars)}`}>
                <span>{format(day, { weekday: 'narrow' })}</span>
                <b>{day > today ? '' : stars}</b>
              </li>
            ))}
          </ol>
          {lines.length > 0 && (
            <ul className="star-lines">
              {lines.map((r) => (
                <li key={r.id}>
                  <span>{r.text}<small>{format(r.doneOn, { weekday: 'long' })} · {starCount(r.stars ?? 0)}{r.state === 'bonus' && ' · Bonus'}</small></span>
                  {parent && <button aria-label={`Remove ${r.text}`} onClick={() => onRemove(r)}>Remove</button>}
                </li>
              ))}
            </ul>
          )}
          <p className="quiet">Last week: {progress(weekTotal(records, child.id, lastWeek), goalFor(goals, child.id, lastWeek))}</p>
        </>
      )}
      {parent && !goal?.paused && next && next.stars > 0 && <p className="quiet">From Monday: {next.reward && `${next.reward}, `}{starCount(next.stars)}</p>}
      {parent && (
        <div className="row">
          {!goal?.paused && <button aria-expanded={open === 'goal'} onClick={() => setOpen(open === 'goal' ? null : 'goal')}>{goal?.stars ? 'Change reward' : 'Set reward'}</button>}
          {!goal?.paused && <button aria-expanded={open === 'bonus'} onClick={() => setOpen(open === 'bonus' ? null : 'bonus')}>Give extra stars</button>}
          {!goal?.paused && bonuses && <button aria-expanded={open === 'numbers'} onClick={() => setOpen(open === 'numbers' ? null : 'numbers')}>Bonuses</button>}
          <button onClick={() => { pause(!goal?.paused); setOpen(null); }}>{goal?.paused ? 'Start stars again' : 'Pause stars'}</button>
        </div>
      )}
      {open === 'goal' && (
        <GoalForm
          goal={goal?.stars ? goal : undefined}
          onSave={(stars, reward, from) => {
            const start = from === 'now' ? week : nextWeek;
            onGoals([{ id: goalId(child.id, start), personId: child.id, from: start, stars, reward, paused: false }], from === 'now' && next ? [next.id] : []);
            setOpen(null);
          }}
        />
      )}
      {open === 'bonus' && (
        <BonusForm onAdd={(text, stars) => {
          onRecord({ id: crypto.randomUUID(), choreId: '', person: child.id, by: [child.id], due: today, doneOn: today, state: 'bonus', stars, text, at: Date.now() });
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

export const rewardRecord = (child: Person, goal: Goal, week: Day, today: Day): ChoreRecord =>
  ({ id: rewardId(child.id, week), choreId: '', person: child.id, by: [child.id], due: week, doneOn: today, state: 'rewarded', stars: 0, text: goal.reward, at: Date.now() });

/** A form opens under the buttons, which can be below the visible part of the sheet. */
const bringIntoView = (form: HTMLElement | null) => form?.scrollIntoView({ block: 'nearest' });

function GoalForm({ goal, onSave }: { goal: Goal | undefined; onSave: (stars: number, reward: string, from: 'now' | 'monday') => void }) {
  const [stars, setStars] = useState(goal?.stars ?? 10);
  const [reward, setReward] = useState(goal?.reward ?? '');
  // The price must not move away from a child in the middle of a week, unless it was a mistake.
  const [from, setFrom] = useState<'now' | 'monday'>(goal ? 'monday' : 'now');
  return (
    <div className="star-form" ref={bringIntoView}>
      <label className="field">Reward (can be empty)<input value={reward} maxLength={60} onChange={(e) => setReward(e.target.value)} /></label>
      <Stepper label="Stars needed" value={stars} min={1} max={99} onChange={setStars} />
      {goal && (
        <div className="options" role="group" aria-label="Start">
          <button aria-pressed={from === 'monday'} onClick={() => setFrom('monday')}>From Monday</button>
          <button aria-pressed={from === 'now'} onClick={() => setFrom('now')}>This week</button>
        </div>
      )}
      <div className="row"><button className="primary" onClick={() => onSave(stars, reward.trim(), from)}>Save reward</button></div>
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
