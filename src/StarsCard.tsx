import { useContext } from 'react';
import type { Backend } from './backend';
import { choreWeek } from './chores';
import type { Day } from './dates';
import { StarIcon } from './Icons';
import { Badge, PeopleContext } from './People';
import { goalFor, weekTotal } from './stars';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';

/** The stars of this week for each child: one line in "Today", or next to the title while the sidebar is closed.
 * The wall shows them at all times (owner, 2026-12-31). Nothing can be changed here.
 * It is not a card of its own: that took 116 px, and the last line of "Coming up" left the screen on a full day. */
export function Stars({ backend, today }: { backend: Backend; today: Day }) {
  const people = useContext(PeopleContext);
  const { records } = useChoreLog(backend, today);
  const goals = useList(backend, 'goals').items;
  const week = choreWeek(today);
  // A number that is not known yet is not 0.
  if (!records || !goals) return null;
  const children = people.filter((p) => p.kind === 'child' && !p.removed && !goalFor(goals, p.id, week)?.paused);
  if (children.length === 0) return null;
  return (
    <ul className="stars-now" aria-label="Stars this week">
      <li aria-hidden="true"><StarIcon /></li>
      {children.map((child) => (
        <li key={child.id} aria-label={`${child.name}: ${weekTotal(records, child.id, week)} this week`}>
          <Badge person={child} /><span>{child.name}</span><b>{weekTotal(records, child.id, week)}</b>
        </li>
      ))}
    </ul>
  );
}
