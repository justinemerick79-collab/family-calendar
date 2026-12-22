import { useContext, useEffect, useState, type CSSProperties } from 'react';
import type { Backend } from './backend';
import { ANYONE, checksOf, choreWeek, inOrder, isFinished, isLater, PARTS, readChore, recordId, turnFor, type Chore, type ChoreRecord, type StoredChore, type Turn } from './chores';
import { ChoreSheet, scheduleOf } from './ChoreSheet';
import { addDays, toDay, type Day } from './dates';
import { newItemId, type Person } from './lists';
import { Badge, byAge, isFor, OnlyContext, PeopleContext, PeopleButtons } from './People';
import { Sheet } from './Sheet';
import { goalFor, rewardOwed, type Goal } from './stars';
import { rewardRecord, starCount, StarRow, StarSheet } from './StarSheet';
import { useList } from './useList';
import { isWall } from './wall';

const UNDO_MS = 5000;
const SETTLE_MS = 5000;
const OPEN_MS = 30_000;
const NO_GOALS: Goal[] = [];

export function ChoreList({ backend, now }: { backend: Backend; now: Date }) {
  const people = useContext(PeopleContext);
  const { only, show } = useContext(OnlyContext);
  const { items, error, run } = useList(backend, 'chores');
  const goalList = useList(backend, 'goals');
  const goals = goalList.items ?? NO_GOALS;
  const today = toDay(now);
  const week = choreWeek(today);
  // Last week too, because a chore from then can still be overdue.
  const { records, logError } = useChoreLog(backend, addDays(week, -7));
  const [editing, setEditing] = useState<{ chore: Chore | null; turn?: Turn } | null>(null);
  const [asking, setAsking] = useState<Turn | null>(null);
  const [starsOf, setStarsOf] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ label: string; back: () => Promise<void> } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(id);
  }, [undo]);

  // The time of the last check. A group waits a moment before it folds, so that a wrong tap is easy to take back.
  const [checkedAt, setCheckedAt] = useState(0);
  useEffect(() => {
    if (!checkedAt) return;
    const id = setTimeout(() => setCheckedAt(0), SETTLE_MS);
    return () => clearTimeout(id);
  }, [checkedAt]);
  // A finished group that someone opened closes by itself, because the wall has no one to tidy it.
  useEffect(() => {
    if (!opened) return;
    const id = setTimeout(() => setOpened(null), OPEN_MS);
    return () => clearTimeout(id);
  }, [opened]);

  const chores = (items ?? []).map((c) => readChore(c, people));
  const log = new Map(records?.map((r) => [r.id, r]));
  const present = people.filter((p) => !p.removed);
  const groups = present.filter((p) => isFor([p.id], only)).sort((a, b) => Number(b.kind === 'child') - Number(a.kind === 'child') || byAge(a, b));
  const turnsOf = (person: string) =>
    chores.filter((c) => checksOf(c, people).includes(person)).flatMap((c) => turnFor(c, person, today, log) ?? []).sort(inOrder(now));
  const shown = [...groups.map((p) => ({ person: p as Person | null, turns: turnsOf(p.id) })), { person: null, turns: turnsOf(ANYONE) }].filter((g) => g.turns.length > 0 || g.person?.kind === 'child' || (only && g.person));
  const children = groups.filter((p) => p.kind === 'child');
  const child = children.find((p) => p.id === starsOf);
  const hasStars = (person: Person | null) => person?.kind === 'child' && !goalFor(goals, person.id, week)?.paused;

  const close = ({ chore, person, due }: Turn, state: ChoreRecord['state'], by: string[]) => {
    const id = recordId(chore, person, due);
    const once = chore.when === 'once';
    run(backend.saveRecord({ id, choreId: chore.id, person, by, due, doneOn: today, state, stars: state === 'done' ? chore.stars : 0, text: chore.text, at: Date.now() }, once));
    // A wrong check needs no Undo: a second tap opens it. A skipped chore is gone from the list.
    if (state === 'done') setCheckedAt(Date.now());
    else setUndo({ label: 'Skipped.', back: () => backend.removeRecord({ id, choreId: chore.id, person }, once) });
  };
  const tap = (turn: Turn) => {
    if (turn.done) {
      run(backend.removeRecord({ id: recordId(turn.chore, turn.person, turn.due), choreId: turn.chore.id, person: turn.person }, turn.chore.when === 'once'));
    } else if (turn.person === ANYONE && present.length > 0) setAsking(turn);
    else close(turn, 'done', turn.person === ANYONE ? [] : [turn.person]);
  };
  const remove = (id: string) => {
    const stored = items!.find((c) => c.id === id)!;
    run(backend.removeItems('chores', [id]));
    setUndo({ label: 'Removed.', back: () => backend.addItem('chores', stored) });
    setEditing(null);
    setShowAll(false);
  };
  const save = (fields: Omit<StoredChore, 'id' | 'createdAt'>) => {
    run(editing!.chore ? backend.changeItem('chores', editing!.chore.id, fields) : backend.addItem('chores', { id: newItemId(), createdAt: Date.now(), ...fields }));
    // What was just saved must not be hidden.
    if (!isFor(fields.people, only)) show(null);
    setEditing(null);
  };

  return (
    <section className="list" aria-label="Chores">
      <div className="row">
        <button className="primary" onClick={() => setEditing({ chore: null })}>+ Add chore</button>
        {chores.length > 0 && <button onClick={() => setShowAll(true)}>All chores</button>}
      </div>
      {(error || logError || goalList.error) && <p className="banner" role="alert">{error || logError || goalList.error}</p>}
      {records && children.map((p) => {
        const lastWeek = addDays(week, -7);
        const goal = rewardOwed(records, goals, p.id, lastWeek);
        if (!goal) return null;
        const record = rewardRecord(p, goal, lastWeek, today);
        return (
          <div key={p.id} className="reward-line">
            <p>{p.name} earned a reward last week: {goal.reward}</p>
            {!isWall() && <button onClick={() => { run(backend.saveRecord(record, false)); setUndo({ label: 'Reward given.', back: () => backend.removeRecord(record, false) }); }}>Reward given</button>}
          </div>
        );
      })}
      <div className="chore-groups">{items && records && goalList.items && shown.map(({ person, turns }) => {
        const key = person?.id ?? ANYONE;
        const name = person?.name ?? 'Anyone';
        const done = turns.filter((t) => t.done).length;
        const canFold = turns.length > 0 && done === turns.length && !checkedAt && !undo;
        const folded = canFold && opened !== key;
        const current = turns.filter((t) => !isLater(t, now));
        const later = turns.filter((t) => isLater(t, now));
        const rows = (list: Turn[]) => <ul>{list.map((t) => <Row key={t.chore.id} turn={t} stars={hasStars(person) ? t.chore.stars : 1} onTap={() => tap(t)} onEdit={() => setEditing({ chore: t.chore, turn: t })} />)}</ul>;
        return (
          <div key={key} className="chore-group" role="group" aria-label={name} style={person ? { '--own': `var(--person-${person.color})` } as CSSProperties : undefined}>
            {present.length > 0 && (
              <h3>
                {person && <Badge person={person} />}
                {canFold ? <button aria-expanded={!folded} onClick={() => setOpened(folded ? key : null)}>{name}: all done<small aria-hidden="true">{folded ? '▼' : '▲'}</small></button> : <><span>{name}</span> {turns.length ? <small className="meter" style={{ '--done': `${(100 * done) / turns.length}%` } as CSSProperties}>{done} of {turns.length}</small> : <small>No chores today</small>}</>}
              </h3>
            )}
            {person?.kind === 'child' && <StarRow child={person} records={records} goals={goals} today={today} onOpen={() => setStarsOf(person.id)} />}
            {!(folded && present.length > 0) && (
              <>
                {current.length > 0 && rows(current)}
                {later.length > 0 && <><h4>Later today</h4>{rows(later)}</>}
              </>
            )}
          </div>
        );
      })}</div>
      {items && records && (shown.length === 0 || chores.length === 0) && <p className="quiet">{chores.length ? 'No chores today.' : 'No chores yet.'}</p>}
      {undo && <div className="undo" role="status">{undo.label} <button onClick={() => { run(undo.back()); setUndo(null); }}>Undo</button></div>}

      {child && records && (
        <StarSheet
          child={child}
          records={records}
          goals={goals}
          today={today}
          onClose={() => setStarsOf(null)}
          onRecord={(record) => run(backend.saveRecord(record, false))}
          // A chore that was removed has nothing left to mark.
          onRemove={(record) => run(backend.removeRecord(record, chores.some((c) => c.id === record.choreId && c.when === 'once')))}
          onGoals={(save, drop = []) => {
            save.forEach((goal) => goalList.run(backend.addItem('goals', goal)));
            if (drop.length) goalList.run(backend.removeItems('goals', drop));
          }}
        />
      )}
      {asking && <WhoDidIt text={asking.chore.text} onClose={() => setAsking(null)} onChoose={(person) => { close(asking, 'done', [person]); setAsking(null); }} />}
      {showAll && (
        <AllChores
          chores={chores}
          onClose={() => setShowAll(false)}
          onEdit={(chore) => setEditing({ chore })}
          onClear={(ids) => run(backend.removeItems('chores', ids))}
        />
      )}
      {editing && (
        <ChoreSheet
          chore={editing.chore}
          today={today}
          isOld={!items?.find((c) => c.id === editing.chore?.id)?.when}
          onClose={() => setEditing(null)}
          onSave={save}
          onRemove={remove}
          onSkip={editing.turn && !editing.turn.done && editing.turn.chore.when !== 'once' ? () => { close(editing.turn!, 'skipped', []); setEditing(null); } : undefined}
        />
      )}
    </section>
  );
}

function useChoreLog(backend: Backend, since: Day) {
  const [records, setRecords] = useState<ChoreRecord[]>();
  const [logError, setLogError] = useState('');
  useEffect(() => backend.watchChoreLog(since, setRecords, setLogError), [backend, since]);
  return { records, logError };
}

/** `stars` is written only when it is not the usual 1. */
function Row({ turn: { chore, done, late, by, person }, stars, onTap, onEdit }: { turn: Turn; stars: number; onTap: () => void; onEdit: () => void }) {
  const people = useContext(PeopleContext);
  const part = chore.part === 'any' ? '' : PARTS.find(([p]) => p === chore.part)![1];
  const names = person === ANYONE ? people.filter((p) => by.includes(p.id)).map((p) => p.name).join(', ') : '';
  const overdue = late && !done;
  const more = [part, names, stars === 1 ? '' : stars === 0 ? 'No stars' : starCount(stars)].filter(Boolean).join(' · ');
  return (
    <li>
      <button className="check" role="checkbox" aria-checked={done} onClick={onTap}>
        <span className="box" aria-hidden="true">{done && '✓'}</span>
        <span className="text">
          {chore.text}
          {(overdue || more) && <small>{overdue && <b className="overdue">Overdue</b>}{overdue && more && ' · '}{more}</small>}
        </span>
      </button>
      <button className="edit" aria-label={`Edit ${chore.text}`} onClick={onEdit}>⋯</button>
    </li>
  );
}

function WhoDidIt({ text, onClose, onChoose }: { text: string; onClose: () => void; onChoose: (person: string) => void }) {
  return (
    <Sheet title="Who did it?" onClose={onClose}>
      <p className="detail">{text}</p>
      <div className="options"><PeopleButtons value={[]} onChange={([person]) => onChoose(person!)} /></div>
    </Sheet>
  );
}

function AllChores({ chores, onClose, onEdit, onClear }: { chores: Chore[]; onClose: () => void; onEdit: (chore: Chore) => void; onClear: (ids: string[]) => void }) {
  const people = useContext(PeopleContext);
  const sorted = [...chores].sort((a, b) => a.createdAt - b.createdAt);
  const finished = sorted.filter((c) => isFinished(c, people));
  const rows = (list: Chore[]) => (
    <div className="cards">
      {list.map((c) => {
        const names = people.filter((p) => checksOf(c, people).includes(p.id)).sort(byAge).map((p) => p.name).join(', ');
        return <button key={c.id} className="chore-line" onClick={() => onEdit(c)}>{c.text}<small>{names || 'Anyone'} · {scheduleOf(c)}</small></button>;
      })}
    </div>
  );
  return (
    <Sheet title="All chores" onClose={onClose}>
      {rows(sorted.filter((c) => !finished.includes(c)))}
      {finished.length > 0 && (
        <>
          <h3>Finished</h3>
          {rows(finished)}
          <div className="row"><button onClick={() => onClear(finished.map((c) => c.id))}>Clear finished ({finished.length})</button></div>
        </>
      )}
      {chores.length === 0 && <p className="quiet">No chores yet.</p>}
    </Sheet>
  );
}
