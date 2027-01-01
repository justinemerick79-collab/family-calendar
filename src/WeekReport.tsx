import { useContext, useMemo, useState, type CSSProperties } from 'react';
import type { Backend } from './backend';
import { choreDays, choreTimes } from './choreTime';
import { choreWeek, type Chore, type ChoreRecord } from './chores';
import { addDays, daysFrom, format, weekRange, type Day } from './dates';
import { Badge, isFor, OnlyContext, PeopleContext } from './People';
import { dayText, resultText, weekReport, type ReportLine } from './report';
import { Sheet } from './Sheet';
import { useEvents } from './useEvents';
import { useOnline } from './useOnline';
import { isWall } from './wall';

const WORDS: Partial<Record<ReportLine['state'], string>> = { missed: 'Missed', skipped: 'Skipped', corrected: 'Done, corrected' };

/**
 * For the allowance (owner, 2026-12-31): did each child do the chores of each chore day, from Monday to Sunday.
 * Only phones and laptops can correct a day, because children use the wall. That hides it; it is not a lock.
 */
export function WeekReport({ backend, chores, log, today, onCorrect, onUndo, onClose }: {
  backend: Backend; chores: Chore[]; log: Map<string, ChoreRecord>; today: Day;
  onCorrect: (chore: Chore, child: string, day: Day) => void; onUndo: (chore: Chore, child: string, day: Day) => void; onClose: () => void;
}) {
  const people = useContext(PeopleContext);
  const { only } = useContext(OnlyContext);
  const online = useOnline();
  // The log is loaded for this week and the last one.
  const [last, setLast] = useState(false);
  const week = addDays(choreWeek(today), last ? -7 : 0);
  const days = useMemo(() => daysFrom(week, 7), [week]);
  // The chore days are on the calendar, also the ones that are over.
  const { events, error, refresh } = useEvents(backend, days);
  const parent = !isWall();
  const choreDaysOf = events && [...choreDays(choreTimes(events))].filter((day) => days.includes(day));
  const reports = choreDaysOf && weekReport(chores, people, log, choreDaysOf, today).filter((r) => isFor([r.child.id], only));

  return (
    <Sheet kind={parent ? 'panel' : 'card'} title="Week report" onClose={onClose}>
      <div className="group segmented" role="group" aria-label="Week">
        <button aria-pressed={!last} onClick={() => setLast(false)}>This week</button>
        <button aria-pressed={last} onClick={() => setLast(true)}>Last week</button>
      </div>
      <p className="report-week">{weekRange(days)}</p>
      {!events && (online && !error
        ? <p className="quiet">Loading</p>
        : <><p className="banner" role="alert">{online ? error : 'The report needs a connection'}</p>{online && <div className="row"><button onClick={() => void refresh()}>Try again</button></div>}</>)}
      {choreDaysOf?.length === 0 && <p className="quiet">No chore time this week</p>}
      {choreDaysOf && choreDaysOf.length > 0 && reports!.map((report) => {
        const { child } = report;
        const result = resultText(report);
        return (
          <div key={child.id} className="chore-group report" role="group" aria-label={child.name} style={{ '--own': `var(--person-${child.color})` } as CSSProperties}>
            <h3><Badge person={child} /><span>{child.name}</span><small className={result.endsWith('missed') ? 'overdue' : ''}>{result}</small></h3>
            {/* A child with no chores has only the first line. */}
            {report.days.some((d) => d.lines.length > 0) && report.days.map((day) => {
              const name = format(day.day, { weekday: 'long' });
              const shown = day.lines.filter((l) => WORDS[l.state]);
              return (
                <div key={day.day} className="report-day" role="group" aria-label={`${name}: ${dayText(day, today)}`}>
                  <p><span>{name}<small>{format(day.day, { month: 'short', day: 'numeric' })}</small></span><b>{dayText(day, today)}</b></p>
                  {shown.length > 0 && (
                    <ul>
                      {shown.map(({ chore, state }) => (
                        <li key={chore.id}>
                          <span>{chore.text}<small className={state === 'missed' ? 'overdue' : ''}>{WORDS[state]}</small></span>
                          {parent && state === 'missed' && <button aria-label={`Mark as done: ${chore.text}`} onClick={() => onCorrect(chore, child.id, day.day)}>Mark as done</button>}
                          {parent && state === 'corrected' && <button aria-label={`Undo: ${chore.text}`} onClick={() => onUndo(chore, child.id, day.day)}>Undo</button>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </Sheet>
  );
}
