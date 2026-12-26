import { useContext, type ReactNode } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { DinnerLine } from './DinnerPlan';
import { eventCount, eventsOn, longDay, toDay } from './dates';
import { EventChip } from './EventChip';
import { Holiday } from './Holiday';
import { OnlyContext, PersonPicker } from './People';
import { SharedList } from './SharedList';
import type { ListName } from './lists';
import type { Dinners } from './useDinners';
import type { FamilyWeather } from './useWeather';
import { Weather } from './Weather';

export const LISTS = [['grocery', 'Groceries'], ['chores', 'Chores'], ['notes', 'Notes']] as const;

interface Props {
  backend: Backend;
  now: Date;
  events: CalEvent[] | undefined;
  onEvent: (e: CalEvent) => void;
  list: ListName;
  onList: (list: ListName) => void;
  /** False while the same list is open in the large area. */
  showList: boolean;
  timer: ReactNode;
  weather: FamilyWeather;
  dinners: Dinners;
  onDinner: () => void;
}

const Clock = ({ now }: { now: Date }) => <p className="clock">{now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>;

/** What stays of the sidebar while it is closed. It stands next to the title. */
export const NowBar = ({ now, weather, timer, children }: Pick<Props, 'now' | 'weather' | 'timer'> & { children: ReactNode }) => (
  <div className="now-bar"><Clock now={now} /><Weather weather={weather} now={now} />{timer}{children}</div>
);

/** Clock, weather, the timer while it runs, today's dinner and events and, next to the calendar, one shared list at a time. */
export function Sidebar({ backend, now, events, onEvent, list, onList, showList, timer, weather, dinners, onDinner }: Props) {
  const { only } = useContext(OnlyContext);
  const today = toDay(now);
  const all = eventsOn(events ?? [], today);
  // Finished events make way for what is still to come.
  const todays = all.filter((e) => e.allDay || new Date(e.end) > now);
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
        <div className="today-head">
          <h2>Today{only && ` for ${only.name}`}</h2>
          {todays.length > 0 && <span className="quiet">{eventCount(todays.length)}</span>}
        </div>
        <DinnerLine day={today} plan={dinners} onOpen={onDinner} />
        <div className="cards">
          {todays.map((e) => (
            <EventChip key={e.id} event={e} now={now} onClick={() => onEvent(e)} />
          ))}
          {events && todays.length === 0 && <p className="quiet">{all.length ? 'Nothing else today.' : 'Nothing planned.'}</p>}
        </div>
      </div>
      {showList && <div className="lists-part">
        <div className="tabs" role="group" aria-label="Lists">
          {LISTS.map(([name, label]) => (
            <button key={name} aria-pressed={list === name} onClick={() => onList(name)}>{label}</button>
          ))}
        </div>
        {list === 'chores' && <div className="phone-only"><PersonPicker /></div>}
        <SharedList backend={backend} now={now} list={list} />
      </div>}
    </aside>
  );
}
