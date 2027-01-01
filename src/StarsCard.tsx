import { useContext, type CSSProperties } from 'react';
import type { Backend } from './backend';
import { choreWeek } from './chores';
import type { Day } from './dates';
import { StarIcon } from './Icons';
import { Badge, PeopleContext } from './People';
import { balanceOf, barOf, goalFor, HOUSEHOLD, householdBalance, savingOf, savingText, starsByDay, weekTotal, type Saving } from './stars';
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
  const prizes = useList(backend, 'rewards').items;
  const week = choreWeek(today);
  // A number that is not known yet is not 0.
  if (!records || !goals) return null;
  const children = people.filter((p) => p.kind === 'child' && !p.removed && !goalFor(goals, p.id, week)?.paused);
  if (children.length === 0) return null;
  const together = settings?.spendFrom === 'household';
  const family = book && together ? householdBalance(book, all) : null;
  // The family saves for one reward. The stars of all children this week are on their way to it.
  const goal = family === null ? null : savingOf(settings, prizes, HOUSEHOLD, family, children.reduce((sum, c) => sum + weekTotal(records, c.id, week), 0));
  // The cards must stay in one row. With three, the words are shorter. With four or more, the badge stands for the name and the words go.
  const count = children.length + (family === null ? 0 : 1);
  const size = count > 3 ? ' many' : count === 3 ? ' three' : '';
  return (
    <ul className={`${onOpen ? 'star-cards' : 'star-medals'}${size}`} aria-label="Stars this week">
      {children.map((child) => {
        const stars = weekTotal(records, child.id, week);
        const left = book && !together ? balanceOf(book, child.id) : null;
        const saving = left === null ? null : savingOf(settings, prizes, child.id, left, stars);
        const inside = (
          <>
            <span className="who"><Badge person={child} /><span>{child.name}</span></span>
            {/* A star for each day of the week that gave one. Only a card with room has them. */}
            <span className="days" aria-hidden="true">{starsByDay(records, child.id, week).map(({ day, stars: n }) => <i key={day} className={n > 0 ? 'got' : ''}><StarIcon /></i>)}</span>
            <span className="count"><StarIcon /><b key={stars}>{stars}</b></span>
            {saving ? <Bar saving={saving} /> : <small><span>this week</span>{left !== null && <span>{left} saved</span>}</small>}
          </>
        );
        return (
          <li key={child.id} data-stars={child.id} className={saving ? (saving.ready ? 'saving ready' : 'saving') : ''} aria-label={`${child.name}: ${stars} this week${left === null ? '' : `, ${left} saved`}${saving ? `. ${savingText(saving)}` : ''}`}>
            {onOpen ? <button className="star-card" onClick={() => onOpen(child.id)}>{inside}</button> : <div className="star-card">{inside}</div>}
          </li>
        );
      })}
      {family !== null && (
        <li className={`family${goal ? (goal.ready ? ' saving ready' : ' saving') : ''}`} aria-label={`Family stars: ${family}${goal ? `. ${savingText(goal)}` : ''}`}>
          <div className="star-card"><span className="who"><span>Family</span></span><span className="count"><StarIcon /><b key={family}>{family}</b></span>{goal ? <Bar saving={goal} /> : <small>saved</small>}</div>
        </li>
      )}
    </ul>
  );
}

/** How far the reward is: the solid part is saved, and the lighter part are the stars of this week, which count from Monday. The words say the same. */
function Bar({ saving }: { saving: Saving }) {
  const { solid, light } = barOf(saving);
  return (
    <>
      <span className="bar" aria-hidden="true" style={{ '--solid': `${solid}%`, '--light': `${light}%` } as CSSProperties} />
      <small><span>{saving.ready ? savingText(saving) : <>{saving.saved} of {saving.prize.stars}<i> saved</i> · {saving.prize.text}</>}</span>{!saving.ready && saving.week > 0 && <span>+{saving.week} on Monday</span>}</small>
    </>
  );
}
