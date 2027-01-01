import { useContext } from 'react';
import type { Backend } from './backend';
import { choreWeek } from './chores';
import type { Day } from './dates';
import { StarIcon } from './Icons';
import { Badge, PeopleContext } from './People';
import { balanceOf, goalFor, householdBalance, starsByDay, weekTotal } from './stars';
import { useStarBook } from './useStarBook';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';

/** The stars of this week for each child, and what is saved: a card for each child under "Today", or a medal next to the title while the sidebar is closed.
 * The wall shows them at all times (owner, 2026-12-31). They are made for the children to look at, so gold and the number are large. Nothing can be changed here. */
export function Stars({ backend, today, onOpen }: { backend: Backend; today: Day; /** With none, it is a row of medals. */ onOpen?: (child: string) => void }) {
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
  const family = book && together ? householdBalance(book, all) : null;
  // The cards must stay in one row. With three, the words are shorter. With four or more, the badge stands for the name and the words go.
  const count = children.length + (family === null ? 0 : 1);
  const size = count > 3 ? ' many' : count === 3 ? ' three' : '';
  return (
    <ul className={`${onOpen ? 'star-cards' : 'star-medals'}${size}`} aria-label="Stars this week">
      {children.map((child) => {
        const stars = weekTotal(records, child.id, week);
        const left = book && !together ? balanceOf(book, child.id) : null;
        const inside = (
          <>
            <span className="who"><Badge person={child} /><span>{child.name}</span></span>
            {/* A star for each day of the week that gave one. Only a card with room has them. */}
            <span className="days" aria-hidden="true">{starsByDay(records, child.id, week).map(({ day, stars: n }) => <i key={day} className={n > 0 ? 'got' : ''}><StarIcon /></i>)}</span>
            <span className="count"><StarIcon /><b key={stars}>{stars}</b></span>
            <small><span>this week</span>{left !== null && <span>{left} saved</span>}</small>
          </>
        );
        return (
          <li key={child.id} data-stars={child.id} aria-label={`${child.name}: ${stars} this week${left === null ? '' : `, ${left} saved`}`}>
            {onOpen ? <button className="star-card" onClick={() => onOpen(child.id)}>{inside}</button> : <div className="star-card">{inside}</div>}
          </li>
        );
      })}
      {family !== null && (
        <li className="family" aria-label={`Family stars: ${family}`}>
          <div className="star-card"><span className="who"><span>Family</span></span><span className="count"><StarIcon /><b key={family}>{family}</b></span><small>saved</small></div>
        </li>
      )}
    </ul>
  );
}
