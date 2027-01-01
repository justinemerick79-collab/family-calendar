import { useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { ChoreTimeContext } from './useChoreTime';
import { ANYONE, isLater, PARTS, SCHOOL_DAYS, type Turn } from './chores';
import { toDate, toDay } from './dates';
import type { Person } from './lists';
import { Badge, PeopleContext } from './People';
import { RoutineCard } from './RoutineCard';
import { isNow, type Routine, type RoutineTurn } from './routines';
import { starCount } from './StarSheet';
import { SchoolContext } from './useSchools';

const PARTS_OF_DAY: Routine['part'][] = ['morning', 'afternoon', 'evening'];

/** The routines and chores of one person, or the chores for anyone. `children` is the row with the stars. */
export function ChoreGroup({ person, turns, routines, hasRoutines, now, hasTitle, hasStars, fold, board, timeTitle, onFold, onTap, onEdit, onCheck, onComplete, onOpen, onBack, children }: {
  person: Person | null; turns: Turn[]; routines: RoutineTurn[]; now: Date;
  /** True if the family has routines. Then the chores have a title too. */
  hasRoutines: boolean;
  /** False while the household has no people: then there is only one group. */
  hasTitle: boolean;
  hasStars: boolean;
  fold: 'never' | 'open' | 'closed'; onFold: (closed: boolean) => void;
  /** Set on the chore board: the column has only chores, and a line to add one for today. */
  board?: { onAdd: (text: string) => void; /** The stars of the bonus for all chores, when it was given today. */ bonus: number };
  /** The title over the chores for chore time, before and after it. */
  timeTitle: string;
  onTap: (turn: Turn) => void; onEdit: (turn: Turn) => void;
  onCheck: (turn: RoutineTurn, step: string, done: boolean) => void; onComplete: (turns: RoutineTurn[]) => void; onOpen: () => void;
  /** Set while this person skips today: then only the name shows. */
  onBack: (() => void) | undefined; children: ReactNode;
}) {
  const { goes, hasSchool } = useContext(SchoolContext);
  const name = person?.name ?? 'Anyone';
  const style = person ? { '--own': `var(--person-${person.color})` } as CSSProperties : undefined;
  if (person && onBack) {
    return (
      <div className="chore-group" role="group" aria-label={name} style={style}>
        <div className="off">
          <h3><Badge person={person} /><span>{name} <small>Skipped today</small></span></h3>
          <button aria-label={`Bring back, ${name}`} onClick={onBack}>Bring back</button>
        </div>
        {children}
      </div>
    );
  }
  const today = toDay(now);
  // Nobody expects school on a weekend.
  const isDayOff = person && goes(person.id) && SCHOOL_DAYS.includes(toDate(today).getDay()) && !hasSchool(person.id, today);
  // What is due now. A routine for later, or one from this morning, is not counted.
  const due = [...turns, ...routines.filter((r) => isNow(r, now)).flatMap((r) => r.steps)];
  const done = due.filter((t) => t.done).length;
  // In a chore time, all chores of the day are done together, also those for a later part of it.
  const together = useContext(ChoreTimeContext).on !== null;
  const forTime = board ? [] : turns.filter((t) => t.chore.when === 'time');
  const others = turns.filter((t) => !forTime.includes(t));
  const current = others.filter((t) => together || !isLater(t, now));
  const later = others.filter((t) => !together && isLater(t, now));
  const rows = (list: Turn[]) => <ul>{list.map((t) => <Row key={t.chore.id} turn={t} stars={hasStars ? t.chore.stars : 1} onTap={() => onTap(t)} onEdit={() => onEdit(t)} />)}</ul>;
  return (
    <div className="chore-group" role="group" aria-label={name} style={style}>
      {hasTitle && (
        <h3>
          {person && <Badge person={person} />}
          {fold === 'never' ? (
            <>
              <span>{name}</span>{' '}
              {due.length ? <small className="meter" style={{ '--done': `${(100 * done) / due.length}%` } as CSSProperties}>{board && done === due.length ? `All done${board.bonus ? ` · +${starCount(board.bonus)}` : ''}` : `${done} of ${due.length}`}</small> : <small>{routines.length ? 'Nothing due now' : isDayOff ? 'No school today' : 'No tasks today'}</small>}
            </>
          ) : (
            <button aria-expanded={fold === 'open'} onClick={() => onFold(fold === 'open')}>{name}: {routines.every((r) => r.full) ? 'all done' : 'done for now'}<small aria-hidden="true">{fold === 'open' ? '▲' : '▼'}</small></button>
          )}
        </h3>
      )}
      {children}
      {!(fold === 'closed' && hasTitle) && (
        <>
          {PARTS_OF_DAY.map((part) => {
            const these = routines.filter((r) => r.routine.part === part);
            return these.length > 0 && <RoutineCard key={part} turns={these} now={now} onCheck={onCheck} onComplete={() => onComplete(these)} onOpen={onOpen} />;
          })}
          {hasRoutines && turns.length > 0 && <h4 className="title">Chores</h4>}
          {forTime.length > 0 && <><h4>{timeTitle}</h4>{rows(forTime)}</>}
          {current.length > 0 && rows(current)}
          {later.length > 0 && <><h4>Later today</h4>{rows(later)}</>}
          {board && <AddLine onAdd={board.onAdd} />}
        </>
      )}
    </div>
  );
}

/** One more chore for this person, for today only. */
function AddLine({ onAdd }: { onAdd: (text: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  if (text === null) return <button className="add-extra" onClick={() => setText('')}>+ Add</button>;
  const add = () => {
    if (text.trim()) onAdd(text.trim());
    setText(null);
  };
  return (
    <form className="add-row" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <input autoFocus aria-label="Extra chore for today" placeholder="Extra chore for today" value={text} maxLength={200} enterKeyHint="done" onChange={(e) => setText(e.target.value)} />
      <button className="primary">Add</button>
      <button type="button" onClick={() => setText(null)}>Cancel</button>
    </form>
  );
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
