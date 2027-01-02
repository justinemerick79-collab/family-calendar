import { useContext, type ReactNode } from 'react';
import { Stars } from './StarsCard';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { MealLines } from './DinnerPlan';
import { eventCount, eventsOn, longDay, toDay, type Day } from './dates';
import { EventChip } from './EventChip';
import { Holiday } from './Holiday';
import { countText } from './choreTime';
import { ChoresIcon } from './Icons';
import { shownRoutines } from './routines';
import { ChoreTimeContext } from './useChoreTime';
import { readChore } from './chores';
import { OnlyContext, PeopleContext } from './People';
import { countTasks, tasksText } from './tasks';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';
import { SchoolContext } from './useSchools';
import type { MealKind } from './dinners';
import type { Dinners } from './useDinners';
import type { FamilyWeather } from './useWeather';
import { Weather } from './Weather';

interface Props {
  backend: Backend;
  now: Date;
  events: CalEvent[] | undefined;
  onEvent: (e: CalEvent) => void;
  onTasks: () => void;
  /** Opens the stars of a child, in Tasks. */
  onStars: (child: string) => void;
  /** Only on phones, where a list stands below. Other screens show it in the large area. */
  list: ReactNode;
  timer: ReactNode;
  weather: FamilyWeather;
  dinners: Dinners;
  onMeal: (kind: MealKind) => void;
  coming: ReactNode;
}

const Clock = ({ now }: { now: Date }) => <p className="clock">{now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>;

/** What stays of the sidebar while it is closed. It stands next to the title. */
export const NowBar = ({ backend, now, weather, timer }: Pick<Props, 'backend' | 'now' | 'weather' | 'timer'>) => (
  <div className="now-bar"><Clock now={now} /><Weather weather={weather} now={now} /><Stars backend={backend} today={toDay(now)} />{timer}</div>
);

/** Clock, weather, the timer while it runs, and today: the planned meals, the events and how many tasks are left. */
export function Sidebar({ backend, now, events, onEvent, onTasks, onStars, list, timer, weather, dinners, onMeal, coming }: Props) {
  const { only } = useContext(OnlyContext);
  const today = toDay(now);
  const all = eventsOn(events ?? [], today);
  const choreTime = useContext(ChoreTimeContext);
  // Finished events make way for what is still to come. The chore time that is on stands first, as its own line.
  const todays = all.filter((e) => (e.allDay || new Date(e.end) > now) && e.id !== choreTime.on?.id);
  // It is still an event of the day.
  const shown = todays.length + (choreTime.on && all.includes(choreTime.on) ? 1 : 0);
  return (
    <aside className="sidebar">
      <div className="today-part">
        <div className="now-part">
          <Clock now={now} />
          <p className="date">{longDay(today)}</p>
          <Holiday day={today} />
          <Weather weather={weather} now={now} />
        </div>
        {timer}
        <section className="side-card">
        <div className="today-head">
          <h2>Today{only && ` for ${only.name}`}</h2>
          {shown > 0 && <span className="quiet">{eventCount(shown)}</span>}
        </div>
        {choreTime.on && <button className="tasks-line now" onClick={onTasks}><ChoresIcon /><b>{choreTime.on.title} now</b>{countText(choreTime.count) && <span>{countText(choreTime.count)}</span>}</button>}
        <MealLines day={today} plan={dinners} onOpen={onMeal} />
        <div className="cards">
          {todays.map((e) => (
            <EventChip key={e.id} event={e} now={now} onClick={() => onEvent(e)} />
          ))}
          {events && shown === 0 && <p className="quiet">{all.length ? 'Nothing else today.' : 'Nothing planned.'}</p>}
        </div>
        <TasksLine backend={backend} today={today} onOpen={onTasks} />
        </section>
        <Stars backend={backend} today={today} onOpen={onStars} />
        {coming}
      </div>
      {list && <div className="lists-part">{list}</div>}
    </aside>
  );
}

/** A look at the tasks from the calendar. Nothing can be checked here. */
function TasksLine({ backend, today, onOpen }: { backend: Backend; today: Day; onOpen: () => void }) {
  const people = useContext(PeopleContext);
  const { only } = useContext(OnlyContext);
  const { hasSchool } = useContext(SchoolContext);
  const { isChoreDay } = useContext(ChoreTimeContext);
  const { items: chores } = useList(backend, 'chores');
  const routines = shownRoutines(useList(backend, 'routines').items);
  const { records } = useChoreLog(backend, today);
  if (!chores || !routines || !records) return null;
  const text = tasksText(countTasks({ chores: chores.map((c) => readChore(c, people)), routines, people, log: new Map(records.map((r) => [r.id, r])), hasSchool, isChoreDay }, only, today));
  return text && <button className="tasks-line" onClick={onOpen}><ChoresIcon />{text}</button>;
}
