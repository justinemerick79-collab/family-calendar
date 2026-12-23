import { useContext, type CSSProperties, type ReactNode } from 'react';
import { ANYONE, isLater, PARTS, type Turn } from './chores';
import type { Person } from './lists';
import { Badge, PeopleContext } from './People';
import { starCount } from './StarSheet';

/** The chores of one person, or of anyone. `children` is the row with the stars. */
export function ChoreGroup({ person, turns, now, hasTitle, hasStars, fold, onFold, onTap, onEdit, children }: {
  person: Person | null; turns: Turn[]; now: Date;
  /** False while the household has no people: then there is only one group. */
  hasTitle: boolean;
  hasStars: boolean;
  fold: 'never' | 'open' | 'closed'; onFold: (closed: boolean) => void;
  onTap: (turn: Turn) => void; onEdit: (turn: Turn) => void; children: ReactNode;
}) {
  const name = person?.name ?? 'Anyone';
  const done = turns.filter((t) => t.done).length;
  const current = turns.filter((t) => !isLater(t, now));
  const later = turns.filter((t) => isLater(t, now));
  const rows = (list: Turn[]) => <ul>{list.map((t) => <Row key={t.chore.id} turn={t} stars={hasStars ? t.chore.stars : 1} onTap={() => onTap(t)} onEdit={() => onEdit(t)} />)}</ul>;
  return (
    <div className="chore-group" role="group" aria-label={name} style={person ? { '--own': `var(--person-${person.color})` } as CSSProperties : undefined}>
      {hasTitle && (
        <h3>
          {person && <Badge person={person} />}
          {fold === 'never' ? (
            <>
              <span>{name}</span>{' '}
              {turns.length ? <small className="meter" style={{ '--done': `${(100 * done) / turns.length}%` } as CSSProperties}>{done} of {turns.length}</small> : <small>No chores today</small>}
            </>
          ) : (
            <button aria-expanded={fold === 'open'} onClick={() => onFold(fold === 'open')}>{name}: all done<small aria-hidden="true">{fold === 'open' ? '▲' : '▼'}</small></button>
          )}
        </h3>
      )}
      {children}
      {!(fold === 'closed' && hasTitle) && (
        <>
          {current.length > 0 && rows(current)}
          {later.length > 0 && <><h4>Later today</h4>{rows(later)}</>}
        </>
      )}
    </div>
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
