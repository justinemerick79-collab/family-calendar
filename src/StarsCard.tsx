import { childrenOf } from './lists';
import { useContext, type ReactNode } from 'react';
import type { Backend } from './backend';
import { choreWeek, readChore } from './chores';
import { ChoreTimeContext } from './useChoreTime';
import type { Day } from './dates';
import { StarIcon } from './Icons';
import { Badge, PeopleContext } from './People';
import { shownRoutines } from './routines';
import { SchoolContext } from './useSchools';
import { balanceOf, barOf, goalFor, HOUSEHOLD, householdBalance, medalText, savingOf, savingText, weekTotal, type Saving } from './stars';
import { MAX_SLOTS, tasksOf } from './tasks';
import { useStarBook } from './useStarBook';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';

/** A medal for each child under "Today", or a small one next to the title while the sidebar is closed (owner, 2027-01-01). The ring around the badge closes
 * as the child saves for the reward, and under it is a star for each task of today. The wall shows them at all times (owner, 2026-12-31).
 * All words are short and from a fixed list, so a medal is never cut and the row never scrolls. The names of the child and the reward are in the star window. */
export function Stars({ backend, today, onOpen }: { backend: Backend; today: Day; /** With none, it is a row of small medals. */ onOpen?: (child: string) => void }) {
  const people = useContext(PeopleContext);
  const { hasSchool } = useContext(SchoolContext);
  const { isChoreDay } = useContext(ChoreTimeContext);
  const { records } = useChoreLog(backend, today);
  const goals = useList(backend, 'goals').items;
  const chores = useList(backend, 'chores').items;
  const routines = shownRoutines(useList(backend, 'routines').items);
  const { settings, book, children: all } = useStarBook(backend, today);
  const prizes = useList(backend, 'rewards').items;
  const week = choreWeek(today);
  // A number that is not known yet is not 0.
  if (!records || !goals) return null;
  const children = childrenOf(people).filter((p) => !goalFor(goals, p.id, week)?.paused);
  if (children.length === 0) return null;
  const together = settings?.spendFrom === 'household';
  const family = book && together ? householdBalance(book, all) : null;
  // The family saves for one reward. The stars of all children this week are on their way to it.
  const goal = family === null ? null : savingOf(settings, prizes, HOUSEHOLD, family, children.reduce((sum, c) => sum + weekTotal(records, c.id, week), 0));
  const tasks = chores && routines && { chores: chores.map((c) => readChore(c, people)), routines, people, log: new Map(records.map((r) => [r.id, r])), hasSchool, isChoreDay };
  return (
    <ul className={onOpen ? 'star-cards' : 'star-medals'} aria-label="Stars this week">
      {children.map((child) => {
        const stars = weekTotal(records, child.id, week);
        const left = book && !together ? balanceOf(book, child.id) : null;
        const saving = left === null ? null : savingOf(settings, prizes, child.id, left, stars);
        const done = onOpen && tasks ? tasksOf(tasks, child.id, today) : [];
        const todayText = done.length > 0 ? `${done.filter(Boolean).length} of ${done.length} today` : null;
        const words = medalText(saving, left);
        const ring = <Ring saving={saving} plain={together}><Badge person={child} /></Ring>;
        return (
          <li key={child.id} data-stars={child.id} className={saving?.ready ? 'ready' : ''} aria-label={`${child.name}: ${stars} this week${left === null ? '' : `, ${left} saved`}${saving ? `. ${savingText(saving)}` : ''}`}>
            {onOpen ? (
              <button className="star-card" aria-label={`${child.name}: ${todayText ? `${todayText}. ` : ''}Show the stars`} onClick={() => onOpen(child.id)}>
                {ring}
                {done.length > MAX_SLOTS ? <span className="today">{todayText}</span>
                  : done.length > 0 && <span className="today">{done.map((got, i) => <i key={`${i}${got}`} className={got ? 'got' : ''}><StarIcon /></i>)}</span>}
                <small><span><b key={stars}>{stars}</b> this week</span>{words && <span>{words}</span>}</small>
              </button>
            ) : <div className="star-card">{ring}<span className="count"><StarIcon /><b key={stars}>{stars}</b></span></div>}
          </li>
        );
      })}
      {family !== null && (
        <li className={`family${goal?.ready ? ' ready' : ''}`} aria-label={`Family stars: ${family}${goal ? `. ${savingText(goal)}` : ''}`}>
          <div className="star-card">
            <Ring saving={goal} plain={false}><StarIcon /></Ring>
            {onOpen ? <small><span>Family</span><span>{medalText(goal, family)}</span></small> : <span className="count"><b key={family}>{family}</b></span>}
          </div>
        </li>
      )}
    </ul>
  );
}

/** How far the reward is: the dark part of the ring is saved, and the lighter part are the stars of this week, which count from Monday. With no reward the ring is dotted. */
function Ring({ saving, plain, children }: { saving: Saving | null; /** The child does not save alone: no ring. */ plain: boolean; children: ReactNode }) {
  const { solid, light } = saving ? barOf(saving) : { solid: 0, light: 0 };
  return (
    <span className={`ring${saving ? '' : ' none'}`}>
      {!plain && (
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <circle className="track" cx="20" cy="20" r="17" pathLength="100" />
          {solid > 0 && <circle className="solid" cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${solid} 100`} />}
          {light > 0 && <circle className="light" cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${light} 100`} strokeDashoffset={-solid} />}
        </svg>
      )}
      {children}
    </span>
  );
}
