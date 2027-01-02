import { messageOf } from './backend';
import { useContext, useState } from 'react';
import type { SchoolDate } from '../functions/src/types';
import type { Backend } from './backend';
import { addDays, format, formatTime, toDay, type Day } from './dates';
import { useUnsaved } from './left';
import { newItemId } from './lists';
import { PeopleButtons, PeopleContext } from './People';
import { DateField, TimeField } from './Pickers';
import { changesOf, inOrderOfDay, questions, readLines, titleKey, unanswered, type OwnDay, type School, type SchoolFields, type SchoolKind } from './schools';
import { Help } from './Help';
import { Sheet } from './Sheet';
import type { FamilySchools } from './useSchools';

const KINDS: [SchoolKind, string][] = [['off', 'No school'], ['early', 'Early'], ['normal', 'Normal day']];
const WEEKDAYS = [1, 2, 3, 4, 5];
/** 2026-12-20 is a Sunday. */
const weekdayName = (n: number) => format(addDays('2026-12-20', n), { weekday: 'long' });
const short = (day: Day) => format(day, { month: 'short', day: 'numeric', year: 'numeric' });
const rangeText = ({ from, to }: { from: Day; to: Day }) => (from === to ? short(from) : `${short(from)} – ${short(to)}`);

/** The "Schools" part of Settings. */
export function SchoolSettings({ backend, family }: { backend: Backend; family: FamilySchools }) {
  const people = useContext(PeopleContext);
  const [editing, setEditing] = useState<School | 'new' | null>(null);
  const { schools, error, run, datesOf, isOld, remember } = family;
  return (
    <section className="setting" aria-label="Schools">
      <div className="setting-head"><h3>Schools</h3><button onClick={() => setEditing('new')}>+ Add school</button></div>
      {error && <p className="banner" role="alert">{error}</p>}
      <div className="cards">
        {schools.map((s) => {
          const open = unanswered(s, datesOf(s)).length;
          return (
            <button key={s.id} className="chore-line" onClick={() => setEditing(s)}>
              {s.name}
              <small>{people.filter((p) => s.people.includes(p.id)).map((p) => p.name).join(', ')}{open > 0 && ` · ${open} date${open === 1 ? ' needs' : 's need'} an answer`}</small>
              {isOld(s) && <small>The calendar link has not answered for two weeks.</small>}
            </button>
          );
        })}
      </div>
      {editing && (
        <SchoolSheet
          backend={backend}
          school={editing === 'new' ? null : editing}
          known={editing === 'new' ? [] : datesOf(editing)}
          onClose={() => setEditing(null)}
          onSave={(id, before, now, dates) => {
            if (dates) remember(id, now.link, dates);
            // Do not wait: with no connection the change is sent later.
            const changes = changesOf(before, now);
            if (editing === 'new') run(backend.addItem('schools', { ...now, id, createdAt: Date.now() }));
            else if (Object.keys(changes).length) run(backend.changeSchool(id, changes));
            setEditing(null);
          }}
          onRemove={() => { run(backend.removeItems('schools', [(editing as School).id])); setEditing(null); }}
        />
      )}
    </section>
  );
}

function SchoolSheet({ backend, school, known, onClose, onSave, onRemove }: {
  backend: Backend; school: School | null; known: SchoolDate[]; onClose: () => void;
  /** `dates` is there after a new reading of the link. */
  onSave: (id: string, before: SchoolFields, now: SchoolFields, dates: SchoolDate[] | null) => void; onRemove: () => void;
}) {
  const [today] = useState(() => toDay(new Date()));
  const [id] = useState(() => school?.id ?? newItemId());
  const [before] = useState<SchoolFields>(() => (school
    ? { name: school.name, people: school.people, link: school.link, answers: school.answers, weekly: school.weekly, days: school.days, summer: school.summer ?? null }
    : { name: '', people: [], link: '', answers: {}, weekly: null, days: {}, summer: null }));
  const [form, setForm] = useState(before);
  const [link, setLink] = useState(before.link);
  const [fresh, setFresh] = useState<SchoolDate[] | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  useUnsaved([form, link]);
  const set = (change: Partial<SchoolFields>) => setForm((last) => ({ ...last, ...change }));
  const dates = fresh ?? (form.link === before.link ? known : []);
  const { weekly, summer } = form;

  async function read() {
    setError('');
    if (!navigator.onLine) return setError('You are offline.');
    setReading(true);
    try {
      setFresh(await backend.trySchoolLink(id, link.trim(), !!school));
      set({ link: link.trim() });
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setReading(false);
    }
  }
  function save() {
    if (!form.name.trim()) return setError('Give the school a name.');
    if (!form.people.length) return setError('Choose who goes there.');
    if (link.trim() && link.trim() !== form.link) return setError('Tap "Read" to check the calendar link.');
    if (weekly && weekly.to < weekly.from) return setError('The weekly early day must end after it starts.');
    if (summer && summer.to < summer.from) return setError('The summer break must not end before it starts.');
    const now = { ...form, name: form.name.trim(), link: link.trim() };
    onSave(id, before, now, now.link ? fresh : null);
  }

  return (
    <Sheet title={school ? school.name : 'Add school'} onClose={onClose} action={<button className="primary" disabled={reading} onClick={save}>Save</button>}>
      {error && <p className="banner" role="alert">{error}</p>}
      <label className="field">Name<input value={form.name} maxLength={60} autoComplete="off" onChange={(e) => set({ name: e.target.value })} /></label>
      <div className="field" role="group" aria-label="Who goes there">Who goes there
        <div className="options"><PeopleButtons childrenOnly value={form.people} onChange={(people) => set({ people })} /></div>
      </div>

      <div className="titled"><h3>Calendar link</h3><Help about="Calendar link">On the website of the school, look for "Subscribe" or "iCal". If there is no link, add the days below.</Help></div>
      <form className="add-row" onSubmit={(e) => { e.preventDefault(); void read(); }}>
        <input aria-label="Calendar link" placeholder="https://" maxLength={1000} autoComplete="off" value={link} onChange={(e) => setLink(e.target.value)} />
        <button disabled={reading || !link.trim()}>{reading ? 'Reading…' : 'Read'}</button>
      </form>
      {fresh && <p role="status">{fresh.length ? `Found ${fresh.length} dates.` : 'This calendar has no dates for whole days.'}</p>}
      {questions(dates).length > 0 && link.trim() !== '' && (
        <>
          <p>What are these days?</p>
          {questions(dates).map((title) => {
            const answer = form.answers[titleKey(title)];
            return (
              <div key={titleKey(title)} className="field" role="group" aria-label={title}>{title}
                <div className="options">
                  {KINDS.map(([kind, name]) => <button key={kind} aria-pressed={answer === kind} onClick={() => set({ answers: { ...form.answers, [titleKey(title)]: kind } })}>{name}</button>)}
                </div>
              </div>
            );
          })}
        </>
      )}

      <h3>Each week</h3>
      <div className="field" role="group" aria-label="Early on">Early on
        <div className="options">
          <button aria-pressed={!weekly} onClick={() => set({ weekly: null })}>No day</button>
          {WEEKDAYS.map((n) => (
            <button key={n} aria-pressed={weekly?.weekday === n} onClick={() => set({ weekly: { ...(weekly ?? { time: '14:00', from: today, to: endOfYear(today) }), weekday: n } })}>{weekdayName(n)}</button>
          ))}
        </div>
      </div>
      {weekly && (
        <>
          <div className="field" role="group" aria-label="School ends at">School ends at
            <div className="when-row"><TimeField label="Early time each week" value={weekly.time} onChange={(time) => set({ weekly: { ...weekly, time } })} /></div>
          </div>
          <div className="field" role="group" aria-label="From and until">From and until
            <div className="when-row">
              <DateField label="First week" value={weekly.from} onChange={(from) => set({ weekly: { ...weekly, from } })} />
              <DateField label="Last week" value={weekly.to} onChange={(to) => set({ weekly: { ...weekly, to } })} />
            </div>
          </div>
        </>
      )}

      <div className="titled"><h3>Summer break</h3><Help about="Summer break">Tasks for "School days" stop in the summer.</Help></div>
      <div className="options" role="group" aria-label="Summer break">
        <button aria-pressed={!summer} onClick={() => set({ summer: null })}>No dates</button>
        <button aria-pressed={Boolean(summer)} onClick={() => set({ summer: summer ?? nextSummer(today) })}>Set dates</button>
      </div>
      {summer && (
        <div className="field" role="group" aria-label="First and last day off">First and last day off
          <div className="when-row">
            <DateField label="First day off" value={summer.from} onChange={(from) => set({ summer: { ...summer, from } })} />
            <DateField label="Last day off" value={summer.to} onChange={(to) => set({ summer: { ...summer, to } })} />
          </div>
        </div>
      )}

      <h3>Days by hand</h3>
      <div className="cards">
        {inOrderOfDay(form.days).map(([key, d]) => (
          <div key={key} className="own-day">
            <span>{d.name || (d.kind === 'off' ? 'No school' : 'Early')}<small>{rangeText(d)} · {d.kind === 'off' ? 'No school' : d.time ? `Out at ${formatTime(d.time)}` : 'Early'}</small></span>
            <button aria-label={`Remove ${d.name}, ${rangeText(d)}`} className="lose" onClick={() => set({ days: Object.fromEntries(Object.entries(form.days).filter(([other]) => other !== key)) })}>Remove</button>
          </div>
        ))}
      </div>
      <AddDays today={today} onAdd={(days) => setForm((last) => {
        const isNew = (d: OwnDay) => !Object.values(last.days).some((o) => o.from === d.from && o.to === d.to && o.name === d.name && o.kind === d.kind);
        return { ...last, days: { ...last.days, ...Object.fromEntries(days.filter(isNew).map((d) => [newItemId(), d])) } };
      })} />

      {school && <div className="row"><button className="lose" onClick={() => setAsking(true)}>Delete school</button></div>}
      {school && asking && (
        <Sheet kind="ask" title={`Delete ${school.name}?`} onClose={() => setAsking(false)}>
          <p>Its days leave the calendar.</p>
          <div className="answers">
            <button className="danger" onClick={onRemove}>Yes, delete it</button>
            <button onClick={() => setAsking(false)}>Keep it</button>
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}

/** The next end of June. */
const endOfYear = (today: Day): Day => `${Number(today.slice(0, 4)) + (today.slice(5) > '06-30' ? 1 : 0)}-06-30`;

/** Only a start for the two fields: each school has its own days. */
const nextSummer = (today: Day) => {
  const year = Number(today.slice(0, 4)) + (today.slice(5) > '08-31' ? 1 : 0);
  return { from: `${year}-07-01`, to: `${year}-08-31` };
};

function AddDays({ today, onAdd }: { today: Day; onAdd: (days: OwnDay[]) => void }) {
  const [isPaste, setIsPaste] = useState(false);
  const [kind, setKind] = useState<OwnDay['kind']>('off');
  const [time, setTime] = useState('12:00');
  const [name, setName] = useState('');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  // What was typed here is lost if the window closes by itself.
  useUnsaved([name, text]);

  const add = () => {
    if (!isPaste) {
      if (to < from) return setMessage('The last day must not be before the first day.');
      onAdd([{ from, to, name: name.trim(), kind, time: kind === 'early' ? time : null }]);
      setName('');
      return setMessage('Added. Tap "Save" at the top to keep it.');
    }
    const { days, rest } = readLines(text, kind, time);
    onAdd(days);
    setText(rest);
    setMessage(`${days.length} added.${rest ? ' The lines that are left are not clear. Write them as 3/29-4/2/2027 Spring Break.' : ' Tap "Save" at the top to keep them.'}`);
  };
  return (
    <>
      <div className="options" role="group" aria-label="How to add">
        <button aria-pressed={!isPaste} onClick={() => setIsPaste(false)}>One day or range</button>
        <button aria-pressed={isPaste} onClick={() => setIsPaste(true)}>Paste several</button>
      </div>
      <div className="field" role="group" aria-label="What kind of day">What kind of day
        <div className="options">
          <button aria-pressed={kind === 'off'} onClick={() => setKind('off')}>No school</button>
          <button aria-pressed={kind === 'early'} onClick={() => setKind('early')}>Early</button>
        </div>
      </div>
      {kind === 'early' && (
        <div className="field" role="group" aria-label="Out at">Out at
          <div className="when-row"><TimeField label="Early time" value={time} onChange={setTime} /></div>
        </div>
      )}
      {isPaste ? (
        <label className="field">Dates, one on each line<textarea rows={5} value={text} maxLength={5000} placeholder="3/29-4/2/2027 Spring Break" onChange={(e) => setText(e.target.value)} /></label>
      ) : (
        <>
          <label className="field">Reason (can be empty)<input value={name} maxLength={60} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
          <div className="field" role="group" aria-label="First and last day">First and last day
            <div className="when-row">
              <DateField label="First day" value={from} onChange={(day) => { setFrom(day); if (to < day || to === from) setTo(day); }} />
              <DateField label="Last day" value={to} onChange={setTo} />
            </div>
          </div>
        </>
      )}
      <div className="row"><button disabled={isPaste && !text.trim()} onClick={add}>{isPaste ? 'Add these days' : 'Add this day'}</button></div>
      {message && <p role="status">{message}</p>}
    </>
  );
}
