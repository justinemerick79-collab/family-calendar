import { useContext, useState } from 'react';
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

/** Birthdays and other counted events before their day. With none, or before it is known which are "All set", nothing shows. */
export function ComingUp({ coming, today, onEvent }: { coming: ComingEvents; today: Day; onEvent: (event: CalEvent) => void }) {
  const { only } = useContext(OnlyContext);
  const [isOpen, setIsOpen] = useState(false);
  const all = (coming.plans ? comingUp(coming.events, coming.plans, today) : []).filter(({ event }) => isFor(event.people, only));
  const more = all.length - LINES;
  const lines = (shown: Coming[]) => shown.map((c) => <Line key={c.event.id} coming={c} onOpen={() => { setIsOpen(false); onEvent(c.event); }} />);
  return (
    <>
      {coming.error && <p className="banner" role="alert">Coming up: {coming.error}</p>}
      {all.length > 0 && (
        <section className="side-card coming" aria-label="Coming up">
          <h2>Coming up</h2>
          {lines(all.slice(0, LINES))}
          {more > 0 && <button className="coming-line" onClick={() => setIsOpen(true)}>{more} more</button>}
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
