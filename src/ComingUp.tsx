import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import { ageOn } from './birthdays';
import { eventColor } from './eventColor';
import { comingUp, daysText, type Coming } from './coming';
import { eventDays, format, type Day } from './dates';
import { CakeIcon } from './Icons';
import { isFor, OnlyContext, PeopleContext } from './People';
import { Sheet } from './Sheet';
import type { ComingEvents } from './useComing';

const LINES = 3;

/** How many lines have room. The star cards stand above, and on a full day the last line left the screen: then one line less shows, down to one. */
function useRoom(count: number) {
  const card = useRef<HTMLElement>(null);
  const [lines, setLines] = useState(LINES);
  // After each drawing: one line less while the part is too full. A phone has one long page, and nothing is cut there.
  useLayoutEffect(() => {
    const part = card.current?.parentElement;
    if (part && lines > 1 && part.scrollHeight > part.clientHeight + 1 && getComputedStyle(part).overflowY === 'auto') setLines(lines - 1);
  });
  // More room, or other content above: start again from all lines. Only a real change counts, or the two effects would call each other without end.
  useEffect(() => {
    const part = card.current?.parentElement;
    if (!part) return;
    let last = '';
    const others = () => [...part.children].filter((el) => el !== card.current);
    const look = () => {
      const now = [part.clientHeight, ...others().map((el) => el.clientHeight)].join();
      if (now !== last) setLines(LINES);
      last = now;
    };
    const sizes = new ResizeObserver(look);
    const watch = () => { sizes.disconnect(); [part, ...others()].forEach((el) => sizes.observe(el)); };
    // The star cards come when their numbers are known.
    const parts = new MutationObserver(watch);
    parts.observe(part, { childList: true });
    watch();
    return () => { sizes.disconnect(); parts.disconnect(); };
  }, [count > 0]);
  return { card, lines: Math.min(lines, count) };
}

/** Birthdays and other counted events before their day. With none, or before it is known which are "All set", nothing shows. */
export function ComingUp({ coming, today, onEvent }: { coming: ComingEvents; today: Day; onEvent: (event: CalEvent) => void }) {
  const { only } = useContext(OnlyContext);
  const [isOpen, setIsOpen] = useState(false);
  const all = (coming.plans ? comingUp(coming.events, coming.plans, today) : []).filter(({ event }) => isFor(event.people, only));
  const { card, lines: room } = useRoom(all.length);
  const more = all.length - room;
  const lines = (shown: Coming[]) => shown.map((c) => <Line key={c.event.id} coming={c} onOpen={() => { setIsOpen(false); onEvent(c.event); }} />);
  return (
    <>
      {coming.error && <p className="banner" role="alert">Coming up: {coming.error}</p>}
      {all.length > 0 && (
        <section ref={card} className="side-card coming" aria-label="Coming up">
          {/* "2 more" stands next to the title: as a line of its own it took the room of an event. */}
          <div className="today-head"><h2>Coming up</h2>{more > 0 && <button className="more" onClick={() => setIsOpen(true)}>{more} more</button>}</div>
          {lines(all.slice(0, room))}
        </section>
      )}
      {isOpen && <Sheet kind="card" title="Coming up" onClose={() => setIsOpen(false)}><div className="coming">{lines(all)}</div></Sheet>}
    </>
  );
}

function Line({ coming: { event, days }, onOpen }: { coming: Coming; onOpen: () => void }) {
  const people = useContext(PeopleContext);
  const { first } = eventDays(event);
  const age = ageOn(event.birthday, first);
  return (
    <button className="coming-line" onClick={onOpen}>
      {event.birthday ? <CakeIcon /> : <i style={{ background: eventColor(event.people, people).dot }} />}
      <span className="clamp">{event.title}{age && `, turns ${age}`}</span>
      <small>{daysText(days)}<span>{format(first, { weekday: 'short', month: 'short', day: 'numeric' })}</span></small>
    </button>
  );
}
