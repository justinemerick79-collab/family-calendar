import { useContext, useState } from 'react';
import type { LinkedAnswer } from '../functions/src/types';
import type { Backend } from './backend';
import { SHOW_CATEGORIES, type Category } from './categories';
import { ColorChoice } from './ColorChoice';
import { eventDays, format, formatTime, toDay, toTime } from './dates';
import { useUnsaved } from './left';
import type { LinkedCalendar } from './linked';
import { newItemId } from './lists';
import { PeopleContext, Who } from './People';
import { Sheet } from './Sheet';
import type { FamilyLinked } from './useLinked';

type Fields = Omit<LinkedCalendar, 'id' | 'createdAt'>;
const NEW: Fields = { name: '', people: [], colorId: null, link: '', shown: true, byTime: false };
const short = (at: Date) => format(toDay(at), { weekday: 'short', month: 'short', day: 'numeric' });

/** The "Linked calendars" part of Settings. */
export function LinkedSettings({ backend, categories, family }: { backend: Backend; categories: Category[]; family: FamilyLinked }) {
  const people = useContext(PeopleContext);
  const [editing, setEditing] = useState<LinkedCalendar | 'new' | null>(null);
  const { calendars, error, run, copyOf, isOld, remember, remove } = family;
  const state = (c: LinkedCalendar) => {
    const at = copyOf(c)?.at;
    if (!c.shown) return 'Hidden';
    return at ? `Updated ${toDay(new Date(at)) === toDay(new Date()) ? '' : `${short(new Date(at))}, `}${formatTime(toTime(new Date(at)))}` : 'Not read yet';
  };
  return (
    <section className="setting" aria-label="Linked calendars">
      <div className="setting-head"><h3>Linked calendars</h3><button onClick={() => setEditing('new')}>+ Add calendar</button></div>
      {error && <p className="banner" role="alert">{error}</p>}
      <div className="cards">
        {calendars.map((c) => (
          <button key={c.id} className="chore-line" onClick={() => setEditing(c)}>
            {c.name}
            <small>{people.filter((p) => c.people.includes(p.id)).map((p) => p.name).join(', ') || 'Whole family'} · {state(c)}</small>
            {c.shown && isOld(c) && <small>The link has not answered for two days.</small>}
          </button>
        ))}
      </div>
      {editing && (
        <LinkedForm
          backend={backend}
          categories={categories}
          calendar={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(id, fields, answer) => {
            if (answer) remember(id, fields.link, answer);
            // Do not wait: with no connection the change is sent later.
            run(editing === 'new' ? backend.addItem('calendars', { ...fields, id, createdAt: Date.now() }) : backend.changeItem('calendars', id, fields));
            setEditing(null);
          }}
          onRemove={(id) => { remove(id); setEditing(null); }}
        />
      )}
    </section>
  );
}

function LinkedForm({ backend, categories, calendar, onClose, onSave, onRemove }: {
  backend: Backend; categories: Category[]; calendar: LinkedCalendar | null; onClose: () => void;
  /** `answer` is there after a new reading of the link. */
  onSave: (id: string, fields: Fields, answer: LinkedAnswer | null) => void; onRemove: (id: string) => void;
}) {
  const [id] = useState(() => calendar?.id ?? newItemId());
  const [form, setForm] = useState<Fields>(() => {
    if (!calendar) return NEW;
    const { name, people, colorId, link, shown, byTime } = calendar;
    return { name, people, colorId, link, shown, byTime };
  });
  const [link, setLink] = useState(form.link);
  const [answer, setAnswer] = useState<LinkedAnswer | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  useUnsaved([form, link]);
  const set = (change: Partial<Fields>) => setForm((last) => ({ ...last, ...change }));

  async function read() {
    setError('');
    if (!navigator.onLine) return setError('You are offline.');
    setReading(true);
    try {
      const found = await backend.tryCalendarLink(id, link.trim(), !!calendar);
      setAnswer(found);
      set({ link: link.trim(), byTime: found.byTime });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setReading(false);
    }
  }
  function save() {
    if (!form.name.trim()) return setError('Give the calendar a name.');
    if (!link.trim() || link.trim() !== form.link) return setError('Tap "Read" to check the calendar link.');
    onSave(id, { ...form, name: form.name.trim() }, answer);
  }

  const next = answer?.events.filter((e) => eventDays(e).last >= toDay(new Date())).slice(0, 3) ?? [];
  return (
    <Sheet title={calendar ? calendar.name : 'Add calendar'} onClose={onClose} action={<button className="primary" disabled={reading} onClick={save}>Save</button>}>
      {error && <p className="banner" role="alert">{error}</p>}
      <label className="field">Name<input value={form.name} maxLength={60} autoComplete="off" onChange={(e) => set({ name: e.target.value })} /></label>
      <h3>Calendar link</h3>
      <p className="quiet">Look for "Subscribe", "Sync" or "iCal" on the website of the team or club.</p>
      <form className="add-row" onSubmit={(e) => { e.preventDefault(); void read(); }}>
        <input aria-label="Calendar link" placeholder="https://" maxLength={1000} autoComplete="off" value={link} onChange={(e) => setLink(e.target.value)} />
        <button disabled={reading || !link.trim()}>{reading ? 'Reading…' : 'Read'}</button>
      </form>
      {answer && (
        <div role="status">
          <p>{answer.isCut ? `Only the first ${answer.events.length} events show.` : answer.events.length ? `Found ${answer.events.length} event${answer.events.length === 1 ? '' : 's'}.` : 'This calendar has no events now.'}{next.length > 0 && ' Next:'}</p>
          {next.map((e) => <p key={e.key} className="quiet">{e.allDay ? format(e.start, { weekday: 'short', month: 'short', day: 'numeric' }) : `${short(new Date(e.start))}, ${formatTime(toTime(new Date(e.start)))}`}: {e.title}</p>)}
          {answer.byTime && <p>If a game moves, it shows as going again.</p>}
        </div>
      )}
      <Who nobody="Whole family" value={form.people} onChange={(people) => set({ people })} />
      {SHOW_CATEGORIES && <ColorChoice label="Color" categories={categories} value={form.colorId} onChange={(colorId) => set({ colorId })} />}
      <button className="toggle" role="switch" aria-checked={form.shown} onClick={() => set({ shown: !form.shown })}>Show in the calendar<b>{form.shown ? 'Yes' : 'No'}</b></button>
      {calendar && <div className="row"><button className="lose" onClick={() => setAsking(true)}>Remove calendar</button></div>}
      {calendar && asking && (
        <Sheet kind="ask" title={`Remove ${calendar.name}?`} onClose={() => setAsking(false)}>
          <p>Its events leave our calendar. The team or club keeps them.</p>
          <div className="answers">
            <button className="danger" onClick={() => onRemove(id)}>Yes, remove it</button>
            <button onClick={() => setAsking(false)}>Keep it</button>
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}
