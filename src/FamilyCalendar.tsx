import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { DEFAULT_CATEGORIES } from './categories';
import { readPlace, savePlace, type Place } from './cooking';
import { CookView } from './CookView';
import { addDays, addMonths, daysFrom, format, monthDays, startOfWeek, toDay, type Day } from './dates';
import { DaySheet } from './DaySheet';
import { AllMeals, DinnerLine, DinnerPlan, DinnerSheet } from './DinnerPlan';
import { dinnerName, type Dinner } from './dinners';
import { EventSheet } from './EventSheet';
import { CalendarIcon, ChoresIcon, DinnerIcon, GroceriesIcon, MoonIcon, NotesIcon, SettingsIcon, SunIcon, TimerIcon } from './Icons';
import { Keyboard } from './Keyboard';
import { MonthView } from './MonthView';
import { isFor, OnlyContext, PeopleContext, PersonPicker } from './People';
import { SettingsSheet } from './SettingsSheet';
import type { ListName, Person } from './lists';
import { SharedList } from './SharedList';
import { LISTS, Sidebar } from './Sidebar';
import { useLook } from './theme';
import { Timer, type TimerOpen } from './Timer';
import { useDinners } from './useDinners';
import { useList } from './useList';
import { useOnline } from './useOnline';
import { useRecipes } from './useRecipes';
import { useTemporary } from './useTemporary';
import { useWide } from './useWide';
import { useEvents } from './useEvents';
import { isWall } from './wall';
import { WeekView } from './WeekView';

type Open = { kind: 'day'; day: Day } | { kind: 'event'; event: CalEvent } | { kind: 'new'; day: Day } | { kind: 'dinner'; day: Day } | { kind: 'meals' } | { kind: 'settings' };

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
  const [view, setView] = useState<'month' | 'week'>('month');
  // null = follow today, so the calendar moves on by itself at midnight.
  const [picked, setPicked] = useState<Day | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [timerOpen, setTimerOpen] = useState<TimerOpen>(null);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [list, setList] = useState<ListName>('grocery');
  // Phones show one part at a time. Bigger screens always show the sidebar, next to the calendar, the dinners or one large list.
  const [section, setPlainSection] = useState<'calendar' | 'dinner' | 'lists'>('calendar');
  // While someone cooks, the recipe has the large area. A choice in the rail ends it.
  const [cooking, setCooking] = useState(readPlace);
  const cookAt = (place: Place | null) => {
    setCooking(place);
    savePlace(place);
  };
  const setSection = (next: typeof section) => {
    cookAt(null);
    setPlainSection(next);
  };
  const { items: people = NOBODY } = useList(backend, 'people');
  const [onlyId, setOnlyId] = useState<string | null>(null);
  const only = people.find((p) => p.id === onlyId && !p.removed) ?? null;
  const online = useOnline();
  const large = useWide() && section === 'lists' && !cooking;
  const dinners = useDinners(backend, today);
  const recipes = useRecipes(backend);
  const [cleared, setCleared] = useTemporary<Dinner | null>(null, UNDO_MS);
  const { look, choice, choose, toggle } = useLook(now);
  const anchor = picked ?? today;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(timer);
  }, []);
  useWhenLeft(isWall() && (cooking !== null || section !== 'calendar' || onlyId !== null), cooking ? COOK_BACK_MS : BACK_MS, useCallback(() => {
    setCooking(null);
    savePlace(null);
    setPlainSection('calendar');
    setOnlyId(null);
  }, []));
  useEffect(() => backend.watchCategories(setCategories), [backend]);

  const days = useMemo(() => (view === 'month' ? monthDays(anchor) : daysFrom(startOfWeek(anchor), 7)), [view, anchor]);
  const shown = useEvents(backend, days);
  const todays = useEvents(backend, useMemo(() => [today], [today]));

  const move = (n: number) => setPicked(view === 'month' ? addMonths(anchor, n) : addDays(startOfWeek(anchor), 7 * n));
  const show = (next: 'month' | 'week') => {
    if (days.includes(today)) setPicked(null);
    setView(next);
  };
  const swipe = useSwipe(move);
  const close = () => setOpen(null);
  const changed = (forPeople?: string[]) => {
    close();
    // What was just saved must not be hidden.
    if (!isFor(forPeople, only)) setOnlyId(null);
    void shown.refresh();
    void todays.refresh();
  };

  const events = (shown.events ?? []).filter((e) => isFor(e.people, only));
  const views = { days, events, today, now, onDay: (day: Day) => setOpen({ kind: 'day', day }), onEvent: (event: CalEvent) => setOpen({ kind: 'event', event }) };

  const onDinner = (day: Day) => setOpen({ kind: 'dinner', day });
  const dinnerProblem = dinners.error || recipes.error;
  const dinnerError = dinnerProblem && <p className="banner" role="alert">Dinner: {dinnerProblem}</p>;

  return (
    <PeopleContext value={people}>
    <OnlyContext value={{ only, show: setOnlyId }}>
      <div className="layout" data-section={cooking ? 'cook' : section}>
        <nav className="rail" aria-label="Sections">
          <button aria-pressed={!cooking && section === 'calendar'} onClick={() => setSection('calendar')}><CalendarIcon />Calendar</button>
          <button aria-pressed={!cooking && section === 'dinner'} onClick={() => setSection('dinner')}><DinnerIcon />Dinner</button>
          {LISTS.map(([name, label]) => {
            const ListIcon = LIST_ICONS[name];
            return (
              <button
                key={name}
                aria-pressed={!cooking && section === 'lists' && list === name}
                onClick={() => {
                  setSection('lists');
                  setList(name);
                }}
              >
                <ListIcon />{label}
              </button>
            );
          })}
          <div className="rail-tools">
            <button onClick={() => setTimerOpen('new')}><TimerIcon />Timer</button>
            <button onClick={toggle} aria-label={look === 'dark' ? 'Use light look' : 'Use dark look'}>{look === 'dark' ? <><SunIcon />Light</> : <><MoonIcon />Dark</>}</button>
            <button onClick={() => setOpen({ kind: 'settings' })}><SettingsIcon />Settings</button>
          </div>
        </nav>
        {cooking ? <CookView
          name={dinners.meals.find((m) => m.id === cooking.mealId)?.name ?? 'Dinner'}
          recipe={recipes.recipeOf(cooking.mealId)}
          place={cooking}
          onPlace={cookAt}
          onTimer={setTimerOpen}
          onClose={() => setSection('calendar')}
        /> : large ? <main className="calendar board">
          <header className="toolbar">
            <h1>{LISTS.find(([name]) => name === list)![1]}</h1>
            {list === 'chores' && <PersonPicker />}
          </header>
          <SharedList backend={backend} now={now} list={list} />
        </main> : section === 'dinner' ? <main className="calendar board">
          <header className="toolbar">
            <h1>Dinner</h1>
            <button onClick={() => setOpen({ kind: 'meals' })}>All meals</button>
          </header>
          {dinnerError}
          <DinnerPlan plan={dinners} recipes={recipes} today={today} onDay={onDinner} />
        </main> : <main className="calendar">
          <header className="toolbar">
            <h1>{view === 'month' ? format(anchor, { month: 'long', year: 'numeric' }) : weekTitle(days)}</h1>
            <PersonPicker />
            <div className="group">
              <button className="icon" onClick={() => move(-1)} aria-label={`Previous ${view}`}>‹</button>
              <button onClick={() => setPicked(null)}>Today</button>
              <button className="icon" onClick={() => move(1)} aria-label={`Next ${view}`}>›</button>
            </div>
            <div className="group segmented" role="group" aria-label="View">
              <button aria-pressed={view === 'month'} onClick={() => show('month')}>Month</button>
              <button aria-pressed={view === 'week'} onClick={() => show('week')}>Week</button>
            </div>
            <div className="group">
              <button className="primary" disabled={!online} onClick={() => setOpen({ kind: 'new', day: days.includes(today) ? today : anchor })}>+ Add</button>
            </div>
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
              <button onClick={() => void shown.refresh()}>Try again</button>
            </p>
          )}
          <div className="view" {...swipe} aria-busy={!shown.events}>
            {view === 'month' ? <MonthView {...views} month={anchor.slice(0, 7)} /> : <WeekView {...views} />}
          </div>
        </main>}
        <Sidebar backend={backend} now={now} events={todays.events?.filter((e) => isFor(e.people, only))} onEvent={views.onEvent} list={list} onList={setList} showList={!large} timer={<Timer open={timerOpen} onOpen={setTimerOpen} />} dinners={dinners} onDinner={() => onDinner(today)} />
      </div>
      {open?.kind === 'day' && (
        <DaySheet online={online} now={now} day={open.day} events={events} dinner={<DinnerLine day={open.day} plan={dinners} onOpen={open.day < today ? undefined : () => onDinner(open.day)} />} onClose={close} onEvent={views.onEvent} onAdd={() => setOpen({ kind: 'new', day: open.day })} />
      )}
      {(open?.kind === 'event' || open?.kind === 'new') && (
        <EventSheet
          backend={backend}
          online={online}
          categories={categories}
          event={open.kind === 'event' ? open.event : null}
          day={open.kind === 'new' ? open.day : today}
          onClose={close}
          onChanged={changed}
        />
      )}
      {open?.kind === 'dinner' && <DinnerSheet day={open.day} today={today} plan={dinners} recipes={recipes} onCook={(mealId) => { cookAt({ mealId, ready: [] }); close(); }} onClose={close} onClear={() => {
        setCleared(dinners.dinners?.get(open.day) ?? null);
        dinners.clear(open.day);
      }} />}
      {open?.kind === 'meals' && <AllMeals plan={dinners} recipes={recipes} onClose={close} />}
      {cleared && <div className="undo over" role="status">Cleared {dinnerName(cleared, dinners.meals)}. <button onClick={() => { dinners.putBack(cleared); setCleared(null); }}>Undo</button></div>}
      {open?.kind === 'settings' && <SettingsSheet backend={backend} categories={categories} look={choice} onLook={choose} onClose={close} />}
      {isWall() && <Keyboard />}
    </OnlyContext>
    </PeopleContext>
  );
}

/** Calls `back` when nobody has touched the screen for a while. */
function useWhenLeft(active: boolean, after: number, back: () => void) {
  useEffect(() => {
    if (!active) return;
    let id = 0;
    const again = () => {
      clearTimeout(id);
      id = window.setTimeout(() => {
        // Never while someone writes: an open form or a half-typed line would be lost.
        if (document.querySelector('[role=dialog], .keyboard')) again();
        else back();
      }, after);
    };
    again();
    addEventListener('pointerdown', again);
    return () => {
      clearTimeout(id);
      removeEventListener('pointerdown', again);
    };
  }, [active, after, back]);
}

function lastUpdated(at: number, today: Day) {
  const d = new Date(at);
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return toDay(d) === today ? time : `${format(toDay(d), { month: 'short', day: 'numeric' })}, ${time}`;
}

function weekTitle(days: Day[]) {
  const [a, b] = [days[0]!, days.at(-1)!];
  const end = a.slice(0, 7) === b.slice(0, 7) ? format(b, { day: 'numeric' }) : format(b, { month: 'short', day: 'numeric' });
  return `${format(a, { month: 'short', day: 'numeric' })} – ${end}, ${b.slice(0, 4)}`;
}

/** A sideways swipe moves to the next or previous month or week. */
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
