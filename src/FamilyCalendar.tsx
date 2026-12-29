import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { DEFAULT_CATEGORIES } from './categories';
import { addDays, addMonths, daysFrom, eventsOn, format, longDay, monthDays, toDay, weekRange, type Day } from './dates';
import { DaySheet } from './DaySheet';
import { DayView } from './DayView';
import { AllMeals, DinnerLine, DinnerPlan, DinnerSheet } from './DinnerPlan';
import { dinnerName, type Dinner } from './dinners';
import { EventSheet, LinkedSheet } from './EventSheet';
import { isOut } from './linked';
import { CalendarIcon, ChoresIcon, DinnerIcon, GroceriesIcon, MoonIcon, NotesIcon, SettingsIcon, SidebarIcon, SunIcon, TimerIcon } from './Icons';
import { Keyboard } from './Keyboard';
import { MonthView } from './MonthView';
import { isFor, OnlyContext, PeopleContext, PersonPicker } from './People';
import { SeasonArt } from './Season';
import { SettingsSheet } from './SettingsSheet';
import type { ListName, Person } from './lists';
import { SharedList } from './SharedList';
import { LISTS, NowBar, Sidebar } from './Sidebar';
import { useLook } from './theme';
import { Timer, type TimerOpen } from './Timer';
import { useDinners } from './useDinners';
import { useList } from './useList';
import { useNight } from './useNight';
import { useOnline } from './useOnline';
import { useRecipes } from './useRecipes';
import { useTemporary } from './useTemporary';
import { useSeason } from './useSeason';
import { useWeather } from './useWeather';
import { useSidebar } from './useSidebar';
import { useEvents } from './useEvents';
import { HolidayContext, useHolidays } from './useHolidays';
import { useLinked } from './useLinked';
import { SchoolContext, useSchools } from './useSchools';
import { isWall } from './wall';
import { WeekView } from './WeekView';

type Open = { kind: 'day'; day: Day } | { kind: 'event'; event: CalEvent } | { kind: 'new'; day: Day; dinner?: boolean; at?: { time: string; people: string[] } } | { kind: 'dinner'; day: Day } | { kind: 'meals' } | { kind: 'settings' };

type View = 'day' | 'week' | 'month';
const VIEWS: [View, string][] = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']];

const NOBODY: Person[] = [];
const LIST_ICONS = { grocery: GroceriesIcon, chores: ChoresIcon, notes: NotesIcon };
/** The wall goes back to the calendar of everyone after this long without a touch. */
const BACK_MS = 3 * 60_000;
/** Food can be in the oven for a long time between two steps. */
const COOK_BACK_MS = 60 * 60_000;
const UNDO_MS = 5000;

export function FamilyCalendar({ backend }: { backend: Backend }) {
  const [now, setNow] = useState(() => new Date());
  const today = toDay(now);
  const [view, setView] = useState<View>('month');
  // null = follow today, so the calendar moves on by itself at midnight.
  const [picked, setPicked] = useState<Day | null>(null);
  const [asked, setAsked] = useState(0);
  const [open, setOpen] = useState<Open | null>(null);
  const [timerOpen, setTimerOpen] = useState<TimerOpen>(null);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [list, setList] = useState<ListName>('grocery');
  // Phones show one part at a time. Bigger screens always show the sidebar, next to the calendar, the dinners or one large list.
  const [section, setSection] = useState<'calendar' | 'dinner' | 'lists'>('calendar');
  const { items: people = NOBODY } = useList(backend, 'people');
  const [onlyId, setOnlyId] = useState<string | null>(null);
  const only = people.find((p) => p.id === onlyId && !p.removed) ?? null;
  const online = useOnline();
  const sidebar = useSidebar();
  const large = sidebar.wide && section === 'lists';
  const dinners = useDinners(backend, today);
  const recipes = useRecipes(backend);
  const weather = useWeather(backend);
  const night = useNight(backend);
  const season = useSeason(today);
  const [removed, setRemoved] = useTemporary<Dinner | null>(null, UNDO_MS);
  const { look, choice, choose, toggle } = useLook(now);
  // A week with today in it always starts with today, also when it was opened some days ago.
  const anchor = picked && !(view === 'week' && daysFrom(picked, 7).includes(today)) ? picked : today;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(timer);
  }, []);
  const cooking = open?.kind === 'dinner';
  useWhenLeft(isWall() && (cooking || section !== 'calendar' || onlyId !== null || (view === 'day' && picked !== null)), cooking, useCallback(() => {
    setOpen((last) => (last?.kind === 'dinner' ? null : last));
    setSection('calendar');
    setOnlyId(null);
    // The day view goes back to the current hour, so also to today.
    if (view === 'day') setPicked(null);
  }, [view]));
  const holidays = useHolidays(backend);
  const schools = useSchools(backend, people, only);
  const linked = useLinked(backend, people);
  useEffect(() => backend.watchCategories(setCategories), [backend]);

  const days = useMemo(() => (view === 'month' ? monthDays(anchor) : daysFrom(anchor, view === 'week' ? 7 : 1)), [view, anchor]);
  // More days than the screen shows, so that there is a copy for the days after midnight if the connection is lost.
  // One day loads its full month, so that the next days show at once.
  const loaded = useEvents(backend, useMemo(() => (view === 'week' ? daysFrom(anchor, 14) : monthDays(anchor)), [view, anchor]));
  const week = useMemo(() => daysFrom(today, 7), [today]);
  const todays = useEvents(backend, week);
  const shown = view === 'day' && !loaded.events && week.includes(anchor) ? todays : loaded;

  const move = (n: number) => {
    const next = view === 'month' ? addMonths(anchor, n) : addDays(anchor, view === 'week' ? 7 * n : n);
    setPicked(view === 'day' && next === today ? null : next);
  };
  const show = (next: View) => {
    if (days.includes(today)) setPicked(null);
    setView(next);
  };
  const swipe = useSwipe(move);
  const close = () => setOpen(null);
  const changed = (forPeople?: string[]) => {
    close();
    // What was just saved must not be hidden.
    if (!isFor(forPeople, only)) setOnlyId(null);
    // Not `shown`: that can be the copy of the next seven days.
    void loaded.refresh();
    void todays.refresh();
  };

  // With no events from Google yet, the day is not known, so the others wait too.
  const events = shown.events ? [...shown.events, ...linked.between(days[0]!, days.at(-1)!)].filter((e) => isFor(e.people, only)) : [];
  const todaysEvents = todays.events && [...todays.events, ...linked.between(today, today)].filter((e) => isFor(e.people, only) && !isOut(e, only));
  const openLinked = open?.kind === 'event' && open.event.linked ? linked.find(open.event.id) ?? open.event : null;
  const views = { days, events, today, now, onDay: (day: Day) => setOpen({ kind: 'day', day }), onEvent: (event: CalEvent) => setOpen({ kind: 'event', event }) };

  const onDinner = (day: Day) => setOpen(dinners.dinners?.has(day) ? { kind: 'dinner', day } : { kind: 'new', day, dinner: true });
  const timer = <Timer open={timerOpen} onOpen={setTimerOpen} />;
  const art = <SeasonArt season={season.season} place="title" />;
  const nowBar = sidebar.closed && <NowBar now={now} weather={weather} timer={timer}>{art}</NowBar>;
  const sidebarButton = sidebar.wide && <button className="icon" onClick={sidebar.toggle} aria-label={sidebar.closed ? 'Show sidebar' : 'Hide sidebar'}><SidebarIcon /></button>;
  const dinnerProblem = dinners.error || recipes.error;
  const dinnerError = dinnerProblem && <p className="banner" role="alert">Dinner: {dinnerProblem}</p>;

  return (
    <PeopleContext value={people}>
    <OnlyContext value={{ only, show: setOnlyId }}>
    <HolidayContext value={holidays.names}>
    <SchoolContext value={schools.days}>
      <div className={`layout${sidebar.closed ? ' no-sidebar' : ''}`} data-section={section}>
        <nav className="rail" aria-label="Sections">
          <button aria-pressed={section === 'calendar'} onClick={() => setSection('calendar')}><CalendarIcon />Calendar</button>
          <button aria-pressed={section === 'dinner'} onClick={() => setSection('dinner')}><DinnerIcon />Dinner</button>
          {LISTS.map(([name, label]) => {
            const ListIcon = LIST_ICONS[name];
            return (
              <button
                key={name}
                aria-pressed={section === 'lists' && list === name}
                onClick={() => {
                  setSection('lists');
                  setList(name);
                }}
              >
                <ListIcon />{label}
              </button>
            );
          })}
          <SeasonArt season={season.season} place="rail" />
          <div className="rail-tools">
            <button onClick={() => setTimerOpen('new')}><TimerIcon />Timer</button>
            <button onClick={toggle} aria-label={look === 'dark' ? 'Use light look' : 'Use dark look'}>{look === 'dark' ? <><SunIcon />Light</> : <><MoonIcon />Dark</>}</button>
            <button onClick={() => setOpen({ kind: 'settings' })}><SettingsIcon />Settings</button>
          </div>
        </nav>
        {large ? <main className="calendar board">
          <header className="toolbar">
            <h1>{LISTS.find(([name]) => name === list)![1]}{!nowBar && art}</h1>
            {nowBar}
            {list === 'chores' && <PersonPicker />}
            {sidebarButton}
          </header>
          <SharedList backend={backend} now={now} list={list} />
        </main> : section === 'dinner' ? <main className="calendar board">
          <header className="toolbar">
            <h1>Dinner{!nowBar && art}</h1>
            {nowBar}
            <button onClick={() => setOpen({ kind: 'meals' })}>All meals</button>
            {sidebarButton}
          </header>
          {dinnerError}
          <DinnerPlan plan={dinners} recipes={recipes} today={today} onDay={onDinner} />
        </main> : <main className="calendar">
          <header className="toolbar" data-view={view}>
            <h1>{view === 'month' ? format(anchor, { month: 'long', year: 'numeric' }) : view === 'day' ? (sidebar.wide ? longDay(anchor) : format(anchor, { weekday: 'short', month: 'long', day: 'numeric' })) : `${weekRange(days)}, ${days.at(-1)!.slice(0, 4)}`}{!nowBar && art}</h1>
            {nowBar}
            <PersonPicker />
            <div className="group">
              <button className="icon" onClick={() => move(-1)} aria-label={`Previous ${view}`}>‹</button>
              <button onClick={() => { setPicked(null); setAsked(asked + 1); }}>Today</button>
              <button className="icon" onClick={() => move(1)} aria-label={`Next ${view}`}>›</button>
            </div>
            <div className="group segmented" role="group" aria-label="View">
              {VIEWS.map(([value, label]) => <button key={value} aria-pressed={view === value} onClick={() => show(value)}>{label}</button>)}
            </div>
            <div className="group">
              <button className="primary" disabled={!online} onClick={() => setOpen({ kind: 'new', day: days.includes(today) ? today : anchor })}>+ Add</button>
            </div>
            {sidebarButton}
            <div className="group phone-tools">
              <button className="icon" onClick={() => setTimerOpen('new')} aria-label="Timer"><TimerIcon /></button>
              <button className="icon" onClick={() => setOpen({ kind: 'settings' })} aria-label="Settings"><SettingsIcon /></button>
            </div>
          </header>
          {dinnerError}
          {!online && (
            <p className="banner" role="status">
              Offline{shown.loadedAt ? `, last updated ${lastUpdated(shown.loadedAt, today)}` : ''}. Events can’t be changed until the connection is back. Lists still work.
            </p>
          )}
          {online && shown.error && (
            <p className="banner" role="alert">
              {shown.events ? 'Could not refresh. Showing the last events loaded.' : 'Could not load events.'} {shown.error}{' '}
              <button onClick={() => void (loaded.refresh(), todays.refresh())}>Try again</button>
            </p>
          )}
          <div className="view" {...swipe} aria-busy={!shown.events}>
            {view === 'month' ? <MonthView {...views} month={anchor.slice(0, 7)} />
              : view === 'day' ? <DayView day={anchor} today={today} now={now} asked={asked} events={shown.events && eventsOn(events, anchor)} onEvent={views.onEvent} onAdd={online ? (at) => setOpen({ kind: 'new', day: anchor, at }) : undefined} />
              : <WeekView {...views} onAdd={online ? (day) => setOpen({ kind: 'new', day }) : undefined} onNext={() => move(1)} />}
          </div>
        </main>}
        {!sidebar.closed && <Sidebar backend={backend} now={now} events={todaysEvents} onEvent={views.onEvent} list={list} onList={setList} showList={!large} timer={timer} weather={weather} dinners={dinners} onDinner={() => onDinner(today)} />}
      </div>
      {open?.kind === 'day' && (
        <DaySheet online={online} now={now} day={open.day} events={events} dinner={<DinnerLine day={open.day} plan={dinners} onOpen={open.day < today ? undefined : () => onDinner(open.day)} />} onClose={close} onEvent={views.onEvent} onAdd={() => setOpen({ kind: 'new', day: open.day })} />
      )}
      {openLinked && <LinkedSheet event={openLinked} categories={categories} onGoing={(person, goes) => linked.setGoing(openLinked, person, goes)} onClose={close} />}
      {!openLinked && (open?.kind === 'event' || open?.kind === 'new') && (
        <EventSheet
          backend={backend}
          online={online}
          categories={categories}
          event={open.kind === 'event' ? open.event : null}
          day={open.kind === 'new' ? open.day : today}
          at={open.kind === 'new' ? open.at : undefined}
          today={today}
          near={weather.town ?? undefined}
          asDinner={open.kind === 'new' && Boolean(open.dinner)}
          plan={dinners}
          recipes={recipes}
          onClose={close}
          onChanged={changed}
        />
      )}
      {open?.kind === 'dinner' && <DinnerSheet day={open.day} today={today} plan={dinners} recipes={recipes} onTimer={setTimerOpen} onClose={close} onRemove={() => {
        setRemoved(dinners.dinners?.get(open.day) ?? null);
        dinners.clear(open.day);
      }} />}
      {open?.kind === 'meals' && <AllMeals plan={dinners} recipes={recipes} onClose={close} />}
      {removed && <div className="undo over" role="status">Removed {dinnerName(removed, dinners.meals)}. <button onClick={() => { dinners.putBack(removed); setRemoved(null); }}>Undo</button></div>}
      {open?.kind === 'settings' && <SettingsSheet backend={backend} town={weather.town} night={night} holidays={holidays} schools={schools} linked={linked} season={season} categories={categories} look={choice} onLook={choose} onClose={close} />}
      {isWall() && <Keyboard />}
    </SchoolContext>
    </HolidayContext>
    </OnlyContext>
    </PeopleContext>
  );
}

/** Calls `back` when nobody has touched the screen for a while. An open recipe has no typed words to lose, so it closes too, but much later. */
function useWhenLeft(active: boolean, cooking: boolean, back: () => void) {
  useEffect(() => {
    if (!active) return;
    let id = 0;
    const again = () => {
      clearTimeout(id);
      id = window.setTimeout(() => {
        // Never while someone writes: an open form or a half-typed line would be lost.
        if (!cooking && document.querySelector('[role=dialog], .keyboard')) again();
        else back();
      }, cooking ? COOK_BACK_MS : BACK_MS);
    };
    again();
    addEventListener('pointerdown', again);
    return () => {
      clearTimeout(id);
      removeEventListener('pointerdown', again);
    };
  }, [active, cooking, back]);
}

function lastUpdated(at: number, today: Day) {
  const d = new Date(at);
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return toDay(d) === today ? time : `${format(toDay(d), { month: 'short', day: 'numeric' })}, ${time}`;
}

/** A sideways swipe moves to the next or previous day, week or month. */
function useSwipe(move: (n: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(e: React.TouchEvent) {
      const t = e.touches[0]!;
      start.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd(e: React.TouchEvent) {
      if (!start.current) return;
      const t = e.changedTouches[0]!;
      const [dx, dy] = [t.clientX - start.current.x, t.clientY - start.current.y];
      start.current = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
    },
  };
}
