import { Activity, useContext, useEffect, useState } from 'react';
import type { Backend } from './backend';
import { AllTasks } from './AllTasks';
import { ANYONE, checksOf, choreWeek, inOrder, isOff, offRecord, readChore, recordId, turnFor, type Chore, type ChoreRecord, type StoredChore, type Turn } from './chores';
import { ChoreGroup } from './ChoreGroup';
import { ChoreSheet } from './ChoreSheet';
import { addDays, toDay, type Day } from './dates';
import { newItemId, type Person } from './lists';
import { byAge, isFor, OnlyContext, PeopleContext, PeopleButtons } from './People';
import { isNow, partName, renewed, routineRecord, routinesFor, type Routine, type RoutineTurn } from './routines';
import { RoutineSheet } from './RoutineSheet';
import { Sheet } from './Sheet';
import { goalFor, rewardOwed, type Goal } from './stars';
import { rewardRecord, StarRow, StarSheet } from './StarSheet';
import { useList } from './useList';
import { useTemporary } from './useTemporary';
import { SchoolContext } from './useSchools';
import { isWall } from './wall';

const UNDO_MS = 5000;
const SETTLE_MS = 5000;
const OPEN_MS = 30_000;
/** Long enough to do one step of a routine. */
const ROUTINE_MS = 2 * 60_000;
const NO_GOALS: Goal[] = [];

/** Routines and chores. On the screen both are "tasks". */
export function ChoreList({ backend, now }: { backend: Backend; now: Date }) {
  const people = useContext(PeopleContext);
  const { only, show } = useContext(OnlyContext);
  const { hasSchool } = useContext(SchoolContext);
  const { items, error, run } = useList(backend, 'chores');
  const routineList = useList(backend, 'routines');
  const goalList = useList(backend, 'goals');
  const goals = goalList.items ?? NO_GOALS;
  const today = toDay(now);
  const week = choreWeek(today);
  // Last week too, because a chore from then can still be overdue.
  const { records, logError } = useChoreLog(backend, addDays(week, -7));
  const [editing, setEditing] = useState<{ chore: Chore | null; turn?: Turn } | { routine: Routine | null } | null>(null);
  const [asking, setAsking] = useState<Turn | null>(null);
  const [starsOf, setStarsOf] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  // A finished group that someone opened closes by itself, because the wall has no one to tidy it.
  const [opened, setOpened] = useTemporary<{ key: string; ms: number } | null>(null, (group) => group?.ms ?? 0);
  // Whose check was the last one. Their group waits a moment before it folds, so that a wrong tap is easy to take back.
  // Only theirs: another group that opens would move the steps under a finger.
  const [settling, setSettling] = useTemporary<{ key: string } | null>(null, SETTLE_MS);
  // `of` = the only group that stays open for it.
  const [undo, setUndo] = useTemporary<{ label: string; back: () => Promise<void>; of?: string } | null>(null, UNDO_MS);

  const chores = (items ?? []).map((c) => readChore(c, people));
  const routines = routineList.items ?? [];
  const log = new Map(records?.map((r) => [r.id, r]));
  const present = people.filter((p) => !p.removed);
  const groups = present.filter((p) => isFor([p.id], only)).sort((a, b) => Number(b.kind === 'child') - Number(a.kind === 'child') || byAge(a, b));
  const turnsOf = (person: string) =>
    chores.filter((c) => checksOf(c, people).includes(person)).flatMap((c) => turnFor(c, person, today, log, hasSchool) ?? []).sort(inOrder(now));
  const off = present.filter((p) => isOff(p.id, today, log)).map((p) => p.id);
  const setOff = (ids: string[]) => {
    ids.filter((id) => !off.includes(id)).forEach((id) => run(backend.saveRecord(offRecord(id, today), false)));
    off.filter((id) => !ids.includes(id)).forEach((id) => run(backend.removeRecord(offRecord(id, today), false)));
  };
  const shown = [...groups.map((p) => ({ person: p as Person | null, turns: turnsOf(p.id), theirs: routinesFor(routines, p.id, today, log, hasSchool) })), { person: null, turns: turnsOf(ANYONE), theirs: [] }]
    .filter((g) => g.turns.length > 0 || g.theirs.length > 0 || g.person?.kind === 'child' || (g.person && (only || off.includes(g.person.id))));
  const children = groups.filter((p) => p.kind === 'child');
  const child = children.find((p) => p.id === starsOf);
  const hasStars = (person: Person | null) => person?.kind === 'child' && !goalFor(goals, person.id, week)?.paused;

  const close = ({ chore, person, due }: Turn, state: ChoreRecord['state'], by: string[]) => {
    const id = recordId(chore, person, due);
    const once = chore.when === 'once';
    run(backend.saveRecord({ id, choreId: chore.id, person, by, due, doneOn: today, state, stars: state === 'done' ? chore.stars : 0, text: chore.text, at: Date.now() }, once));
    // A wrong check needs no Undo: a second tap opens it. A skipped chore is gone from the list.
    if (state === 'done') setSettling({ key: person });
    else setUndo({ label: 'Skipped.', of: person, back: () => backend.removeRecord({ id, choreId: chore.id, person }, once) });
  };
  const tap = (turn: Turn) => {
    if (turn.done) {
      run(backend.removeRecord({ id: recordId(turn.chore, turn.person, turn.due), choreId: turn.chore.id, person: turn.person }, turn.chore.when === 'once'));
    } else if (turn.person === ANYONE && present.length > 0) setAsking(turn);
    else close(turn, 'done', turn.person === ANYONE ? [] : [turn.person]);
  };
  // For a routine that someone does outside its time. A new object starts the wait again.
  const holdOpen = (key: string) => setOpened({ key, ms: ROUTINE_MS });
  const check = (turn: RoutineTurn, step: string, done: boolean) => {
    run(backend.saveSteps(routineRecord(turn.routine, turn.person, today), { [step]: done }));
    if (done) setSettling({ key: turn.person });
    if (opened?.key === turn.person || !isNow(turn, now)) holdOpen(turn.person);
  };
  /** The parents often mark a routine after the child has done all of it. */
  const complete = (turns: RoutineTurn[]) => {
    const { person, routine } = turns[0]!;
    // Undo opens only what this tap checked.
    const save = async (done: boolean) => void (await Promise.all(turns.filter((t) => !t.full).map((t) =>
      backend.saveSteps(routineRecord(t.routine, person, today), Object.fromEntries(t.steps.filter((s) => !s.done).map((s) => [s.id, done]))))));
    run(save(true));
    setSettling({ key: person });
    if (opened?.key === person || turns.some((t) => !isNow(t, now))) holdOpen(person);
    setUndo({ label: `${partName(routine.part)} routine done.`, of: person, back: () => save(false) });
  };
  const removed = (back: () => Promise<void>) => {
    setUndo({ label: 'Removed.', back });
    setEditing(null);
    setShowAll(false);
  };
  const remove = (id: string) => {
    const stored = items!.find((c) => c.id === id)!;
    run(backend.removeItems('chores', [id]));
    removed(() => backend.addItem('chores', stored));
  };
  const removeRoutine = (routine: Routine) => {
    run(backend.removeItems('routines', [routine.id]));
    removed(() => backend.addItem('routines', routine));
  };
  const saved = (forPeople: string[] | undefined) => {
    // What was just saved must not be hidden.
    if (!isFor(forPeople, only)) show(null);
    setEditing(null);
  };
  const save = (chore: Chore | null, fields: Omit<StoredChore, 'id' | 'createdAt'>) => {
    run(chore ? backend.changeItem('chores', chore.id, fields) : backend.addItem('chores', { id: newItemId(), createdAt: Date.now(), ...fields }));
    saved(fields.people);
  };
  const saveRoutine = (old: Routine | null, fields: Omit<Routine, 'id' | 'createdAt'>) => {
    const routine = { id: newItemId(), createdAt: Date.now(), ...old, ...fields };
    run(old ? backend.changeItem('routines', old.id, fields) : backend.addItem('routines', routine));
    renewed(routine, records ?? [], today).forEach((record) => run(backend.saveSteps(record, {})));
    saved(fields.people);
  };

  const problem = error || logError || goalList.error || routineList.error;
  const loaded = items && records && goalList.items && routineList.items;
  const isRoutine = editing !== null && 'routine' in editing;
  const routine = isRoutine ? editing.routine : null;
  const { chore = null, turn } = editing && 'chore' in editing ? editing : {};
  const isNew = editing !== null && !routine && !chore;
  const what = (
    <div className="group segmented" role="group" aria-label="What to add">
      <button aria-pressed={!isRoutine} onClick={() => setEditing({ chore: null })}>Chore</button>
      <button aria-pressed={isRoutine} onClick={() => setEditing({ routine: null })}>Routine</button>
    </div>
  );

  return (
    <section className="list" aria-label="Tasks">
      <div className="row">
        <button className="primary" onClick={() => setEditing({ chore: null })}>+ Add task</button>
        {chores.length + routines.length > 0 && <button onClick={() => setShowAll(true)}>All tasks</button>}
      </div>
      {problem && <p className="banner" role="alert">{problem}</p>}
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
      <div className="chore-groups">{loaded && shown.map(({ person, turns, theirs }) => {
        const key = person?.id ?? ANYONE;
        const due = [...turns, ...theirs.filter((t) => isNow(t, now)).flatMap((t) => t.steps)];
        const canFold = due.length > 0 && due.every((t) => t.done) && settling?.key !== key && !(undo && (undo.of ?? key) === key);
        return (
          <ChoreGroup
            key={key}
            person={person}
            turns={turns}
            routines={theirs}
            hasRoutines={routines.length > 0}
            now={now}
            hasTitle={present.length > 0}
            hasStars={hasStars(person)}
            fold={!canFold ? 'never' : opened?.key === key ? 'open' : 'closed'}
            onFold={(closed) => setOpened(closed ? null : { key, ms: theirs.some((t) => !t.full) ? ROUTINE_MS : OPEN_MS })}
            onTap={tap}
            onEdit={(turn) => setEditing({ chore: turn.chore, turn })}
            onCheck={check}
            onComplete={complete}
            onOpen={() => holdOpen(key)}
            onBack={off.includes(key) ? () => setOff(off.filter((id) => id !== key)) : undefined}
          >
            {person?.kind === 'child' && <StarRow child={person} records={records} goals={goals} today={today} onOpen={() => setStarsOf(person.id)} />}
          </ChoreGroup>
        );
      })}</div>
      {loaded && (shown.length === 0 || chores.length + routines.length === 0) && <p className="quiet">{chores.length + routines.length ? 'No tasks today.' : 'No tasks yet.'}</p>}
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
        <AllTasks
          chores={chores}
          routines={routines}
          off={records && off}
          onOff={setOff}
          onClose={() => setShowAll(false)}
          onChore={(chore) => setEditing({ chore })}
          onRoutine={(routine) => setEditing({ routine })}
          onClear={(ids) => run(backend.removeItems('chores', ids))}
        />
      )}
      {/* A new task has both forms, one of them hidden, so that a change of mind loses no words. */}
      {(routine || isNew) && (
        <Activity mode={isRoutine ? 'visible' : 'hidden'}>
          <RoutineSheet
            routine={routine}
            what={isNew && what}
            onClose={() => setEditing(null)}
            onSave={(fields) => saveRoutine(routine, fields)}
            onRemove={() => removeRoutine(routine!)}
          />
        </Activity>
      )}
      {(chore || isNew) && (
        <Activity mode={isRoutine ? 'hidden' : 'visible'}>
          <ChoreSheet
            chore={chore}
            what={isNew && what}
            today={today}
            isOld={!items?.find((c) => c.id === chore?.id)?.when}
            onClose={() => setEditing(null)}
            onSave={(fields) => save(chore, fields)}
            onRemove={remove}
            onSkip={turn && !turn.done && turn.chore.when !== 'once' ? () => { close(turn, 'skipped', []); setEditing(null); } : undefined}
          />
        </Activity>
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

function WhoDidIt({ text, onClose, onChoose }: { text: string; onClose: () => void; onChoose: (person: string) => void }) {
  return (
    <Sheet kind="card" title="Who did it?" onClose={onClose}>
      <p className="detail">{text}</p>
      <div className="options"><PeopleButtons value={[]} onChange={([person]) => onChoose(person!)} /></div>
    </Sheet>
  );
}
