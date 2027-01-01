import { Activity, useContext, useEffect, useRef, useState } from 'react';
import { countText, nextText, untilText } from './choreTime';
import { ChoreTimeContext } from './useChoreTime';
import { useStarBook } from './useStarBook';
import type { Backend } from './backend';
import { AllTasks } from './AllTasks';
import { ANYONE, checksOf, choreWeek, inOrder, isForChoreTime, isOff, offRecord, readChore, recordId, turnFor, type Chore, type ChoreRecord, type StoredChore, type Turn } from './chores';
import { ChoreGroup } from './ChoreGroup';
import { ChoreSheet } from './ChoreSheet';
import { timeRange, toDay } from './dates';
import { newItemId, type Person } from './lists';
import { byAge, isFor, OnlyContext, PeopleContext, PeopleButtons } from './People';
import { isNow, partName, renewed, routineRecord, routinesFor, shownRoutines, SHOW_ROUTINES, type Routine, type RoutineTurn } from './routines';
import { RoutineSheet } from './RoutineSheet';
import { Sheet } from './Sheet';
import { burst, flyStar } from './starFlight';
import { allDoneStars, bonusChanges, goalFor, type Goal } from './stars';
import { StarRow, StarSheet } from './StarSheet';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';
import { useNow } from './useNow';
import { useTemporary } from './useTemporary';
import { correction } from './report';
import { WeekReport } from './WeekReport';
import { SchoolContext } from './useSchools';

const UNDO_MS = 5000;
const SETTLE_MS = 5000;
const OPEN_MS = 30_000;
/** Long enough to do one step of a routine. */
const ROUTINE_MS = 2 * 60_000;
const NO_GOALS: Goal[] = [];
const NO_ROUTINES: RoutineTurn[] = [];

/** Routines and chores. On the screen both are "tasks". */
export function ChoreList({ backend, starsOf, onStars: setStarsOf }: { backend: Backend; /** The child whose stars are open. The cards in the sidebar open them too. */ starsOf: string | null; onStars: (child: string | null) => void }) {
  // A finished routine folds some seconds after its last step, so this list needs the time more often than the screen around it.
  const now = useNow(5000);
  const people = useContext(PeopleContext);
  const { only, show } = useContext(OnlyContext);
  const { hasSchool } = useContext(SchoolContext);
  const { on, count, times, isChoreDay, known } = useContext(ChoreTimeContext);
  const { items, error, run } = useList(backend, 'chores');
  const routineList = useList(backend, 'routines');
  const goalList = useList(backend, 'goals');
  const prizeList = useList(backend, 'rewards');
  const goals = goalList.items ?? NO_GOALS;
  const today = toDay(now);
  const starBook = useStarBook(backend, today);
  const starSettings = starBook.settings;
  const week = choreWeek(today);
  const { records, logError } = useChoreLog(backend, today);
  const [editing, setEditing] = useState<{ chore: Chore | null; turn?: Turn } | { routine: Routine | null } | null>(null);
  const [asking, setAsking] = useState<Turn | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [showReport, setShowReport] = useState(false);
  // A one-time task that was marked a day late has a mark already. A correction in the report replaces it, and Undo there gives it back.
  const lateMarks = useRef(new Map<string, ChoreRecord>());
  // A finished group that someone opened closes by itself, because the wall has no one to tidy it.
  const [opened, setOpened] = useTemporary<{ key: string; ms: number } | null>(null, (group) => group?.ms ?? 0);
  // Whose check was the last one. Their group waits a moment before it folds, so that a wrong tap is easy to take back.
  // Only theirs: another group that opens would move the steps under a finger.
  const [settling, setSettling] = useTemporary<{ key: string } | null>(null, SETTLE_MS);
  // `of` = the only group that stays open for it.
  const [undo, setUndo] = useTemporary<{ label: string; back: () => Promise<void>; of?: string } | null>(null, UNDO_MS);

  const chores = (items ?? []).map((c) => readChore(c, people));
  const routines = shownRoutines(routineList.items) ?? [];
  const log = new Map(records?.map((r) => [r.id, r]));
  const present = people.filter((p) => !p.removed);
  const groups = present.filter((p) => isFor([p.id], only)).sort((a, b) => Number(b.kind === 'child') - Number(a.kind === 'child') || byAge(a, b));
  const turnsOf = (person: string) =>
    chores.filter((c) => checksOf(c, people).includes(person)).flatMap((c) => turnFor(c, person, today, log, hasSchool, isChoreDay) ?? []).sort(inOrder(now));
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
    // The tapped check has the focus: the star starts there.
    if (state === 'done' && chore.stars > 0) by.filter((id) => hasStars(present.find((p) => p.id === id) ?? null)).forEach((id) => flyStar(document.activeElement, id));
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

  const loaded = items && records && goalList.items && routineList.items;
  // The device that marks a task gives the bonus that the mark earns, and takes back the one that an opened task loses.
  // Not before all is loaded: with no events, no day is a chore day, and a bonus would go away.
  const bonus = loaded && starSettings && known
    ? bonusChanges({ chores, people: present, log, settings: starSettings, hasSchool, isChoreDay, today, paused: present.filter((p) => goalFor(goals, p.id, week)?.paused).map((p) => p.id) })
    : null;
  const bonusKey = bonus ? [...bonus.save.map((r) => `+${r.id}`), ...bonus.remove.map((r) => `-${r.id}`)].join() : '';
  useEffect(() => {
    bonus?.save.forEach((record) => { burst(record.person); void backend.saveRecord(record, false).catch(() => {}); });
    bonus?.remove.forEach((record) => void backend.removeRecord(record, false).catch(() => {}));
    // The key says what to do: the records are new objects at each render.
  }, [backend, bonusKey]);
  const isBoard = (turn: Turn) => isForChoreTime(turn, today);
  const hasTimeChores = chores.some((c) => c.when === 'time');
  const timeToday = times.find((e) => toDay(new Date(e.start)) === today);
  // While a chore time is on, Tasks is the chore board: a column for each person with chores, adults too. The tasks for each day wait under it.
  const onBoard = shown.filter((g) => g.turns.some(isBoard) && !(g.person && off.includes(g.person.id)));
  const board = on && loaded && onBoard.length > 0 ? onBoard : null;
  const rest = shown.filter((g) => g.turns.some((t) => !isBoard(t)) || g.theirs.length > 0 || (g.person && off.includes(g.person.id)));
  const [showRest, setShowRest] = useState(false);
  /** The extra chore of one day: a one-time task for today. */
  const addExtra = (person: Person | null, text: string) =>
    run(backend.addItem('chores', { id: newItemId(), createdAt: Date.now(), text, people: person ? [person.id] : [], when: 'once', part: 'any', stars: 1, date: today, days: [], from: today, finishedBy: {} }));
  const group = ({ person, turns: all, theirs }: (typeof shown)[number], turns: Turn[], extra?: { onAdd: (text: string) => void }) => {
    const key = person?.id ?? ANYONE;
    const due = [...all, ...theirs.filter((t) => isNow(t, now)).flatMap((t) => t.steps)];
    // A column of the board stays open when it is done: everyone must see it.
    const canFold = !extra && due.length > 0 && due.every((t) => t.done) && settling?.key !== key && !(undo && (undo.of ?? key) === key);
    return (
      <ChoreGroup
        key={key}
        person={person}
        turns={turns}
        routines={extra ? NO_ROUTINES : theirs}
        hasRoutines={routines.length > 0}
        now={now}
        hasTitle={present.length > 0}
        hasStars={hasStars(person)}
        board={extra && { ...extra, bonus: person ? allDoneStars(log, person.id, today) : 0 }}
        timeTitle={timeToday ? `Chore time, ${timeRange(timeToday)}` : 'Chore time'}
        fold={!canFold ? 'never' : opened?.key === key ? 'open' : 'closed'}
        onFold={(closed) => setOpened(closed ? null : { key, ms: theirs.some((t) => !t.full) ? ROUTINE_MS : OPEN_MS })}
        onTap={tap}
        onEdit={(turn) => setEditing({ chore: turn.chore, turn })}
        onCheck={check}
        onComplete={complete}
        onOpen={() => holdOpen(key)}
        onBack={!extra && off.includes(key) ? () => setOff(off.filter((id) => id !== key)) : undefined}
      >
        {person?.kind === 'child' && records && <StarRow child={person} records={records} goals={goals} today={today} onOpen={() => setStarsOf(person.id)} />}
      </ChoreGroup>
    );
  };

  const problem = error || logError || goalList.error || routineList.error || prizeList.error;
  const isRoutine = editing !== null && 'routine' in editing;
  const routine = isRoutine ? editing.routine : null;
  const { chore = null, turn } = editing && 'chore' in editing ? editing : {};
  const isNew = editing !== null && !routine && !chore;
  const what = SHOW_ROUTINES && (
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
        {children.length > 0 && <button onClick={() => setShowReport(true)}>Week report</button>}
      </div>
      {problem && <p className="banner" role="alert">{problem}</p>}
      {loaded && !board && hasTimeChores && !isChoreDay(today) && <p className="quiet">{nextText(times, now)}</p>}
      {board && (
        <>
          <p className="time-head"><b>{untilText(on!)}</b>{countText(count) && <span>{countText(count)}</span>}</p>
          <div className="chore-groups chore-board">{board.map((g) => group(g, g.turns.filter(isBoard), { onAdd: (text) => addExtra(g.person, text) }))}</div>
          {rest.length > 0 && <button className="also" aria-expanded={showRest} onClick={() => setShowRest(!showRest)}>Also today ({rest.flatMap((g) => g.turns).filter((t) => !isBoard(t) && !t.done).length})<small aria-hidden="true">{showRest ? '▲' : '▼'}</small></button>}
        </>
      )}
      {loaded && (!board || showRest) && <div className="chore-groups">{(board ? rest : shown).map((g) => group(g, board ? g.turns.filter((t) => !isBoard(t)) : g.turns))}</div>}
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
          bonuses={starSettings && (starSettings.children[child.id] ?? {})}
          onBonuses={(bonuses) => run(backend.saveBonuses(child.id, bonuses))}
          onPause={(save) => save.forEach((goal) => goalList.run(backend.addItem('goals', goal)))}
          stars={starBook.book && starBook.settings && { book: starBook.book, spendFrom: starBook.settings.spendFrom, children: starBook.children }}
          onSpend={(reward) => run(backend.addItem('starBook', reward))}
          onUnspend={(reward) => run(backend.removeItems('starBook', [reward.id]))}
          prizes={prizeList.items && starSettings && { list: prizeList.items, saving: starSettings.saving }}
          onPrize={(prize) => prizeList.run(backend.addItem('rewards', prize))}
          onSaveFor={(who, prize) => run(backend.saveStars({ saving: { [who]: prize } }))}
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
      {showReport && records && (
        <WeekReport
          backend={backend}
          chores={chores}
          log={log}
          today={today}
          onCorrect={(chore, person, day) => {
            const record = correction(chore, person, day);
            const late = log.get(record.id);
            if (late) lateMarks.current.set(record.id, late);
            run(backend.saveRecord(record, chore.when === 'once'));
          }}
          onUndo={(chore, person, day) => {
            const id = recordId(chore, person, day);
            const late = lateMarks.current.get(id);
            run(late ? backend.saveRecord(late, true) : backend.removeRecord({ id, choreId: chore.id, person }, chore.when === 'once'));
          }}
          onClose={() => setShowReport(false)}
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

function WhoDidIt({ text, onClose, onChoose }: { text: string; onClose: () => void; onChoose: (person: string) => void }) {
  return (
    <Sheet kind="card" title="Who did it?" onClose={onClose}>
      <p className="detail">{text}</p>
      <div className="options"><PeopleButtons value={[]} onChange={([person]) => onChoose(person!)} /></div>
    </Sheet>
  );
}
