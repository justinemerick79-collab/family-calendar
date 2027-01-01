import { useContext } from 'react';
import type { Backend } from './backend';
import { choreWeek } from './chores';
import type { Day } from './dates';
import { StarIcon } from './Icons';
import { Badge, PeopleContext } from './People';
import { balanceOf, goalFor, householdBalance, weekTotal } from './stars';
import { useStarBook } from './useStarBook';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';

/** The stars of this week for each child, and what can be spent: one line in "Today", or next to the title while the sidebar is closed.
 * The wall shows them at all times (owner, 2026-12-31). Nothing can be changed here.
 * It is not a card of its own: that took 116 px, and the last line of "Coming up" left the screen on a full day. */
export function Stars({ backend, today }: { backend: Backend; today: Day }) {
  const people = useContext(PeopleContext);
  const { records } = useChoreLog(backend, today);
  const goals = useList(backend, 'goals').items;
  const { settings, book, children: all } = useStarBook(backend, today);
  const week = choreWeek(today);
  // A number that is not known yet is not 0.
  if (!records || !goals) return null;
  const children = people.filter((p) => p.kind === 'child' && !p.removed && !goalFor(goals, p.id, week)?.paused);
  if (children.length === 0) return null;
  const together = settings?.spendFrom === 'household';
  return (
    // With three children or more the badge stands for the name: the line must stay one line next to the tasks.
    <ul className={`stars-now${children.length > 2 ? ' many' : ''}`} aria-label="Stars this week">
      <li aria-hidden="true"><StarIcon /></li>
      {children.map((child) => {
        const stars = weekTotal(records, child.id, week);
        const left = book && !together ? balanceOf(book, child.id) : null;
        return (
          <li key={child.id} aria-label={`${child.name}: ${stars} this week${left === null ? '' : `, ${left} saved`}`}>
            <Badge person={child} /><span>{child.name}</span><p><b>{stars}</b>{left !== null && <small>{left} saved</small>}</p>
          </li>
        );
      })}
      {book && together && <li className="family" aria-label={`Family stars: ${householdBalance(book, all)}`}><span>Family</span><b>{householdBalance(book, all)}</b></li>}
    </ul>
  );
}
