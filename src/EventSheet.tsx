import { useContext, useEffect, useState } from 'react';
import type { CalEvent, PlaceSearch } from '../functions/src/types';
import type { Backend } from './backend';
import { colorOf, type Category } from './categories';
import { ColorChoice } from './ColorChoice';
import { eventDays, formFromEvent, formProblem, longDay, moveStart, newForm, timeRange, toDraft, toSeriesForm, type Day, type EventForm } from './dates';
import { DinnerFields, saveDinner } from './DinnerPlan';
import type { RunTime } from './grocery';
import { useUnsaved } from './left';
import { newEventId } from './lists';
import { Badge, PeopleContext, PeopleNames, Who } from './People';
import { DateField, TimeField } from './Pickers';
import { PlaceField } from './PlaceField';
import { mapLink } from './places';
import { fitTo, isPattern, isRule, isSameRepeat, repeatText } from './repeat';
import { RepeatFields } from './RepeatFields';
import { Sheet } from './Sheet';
import type { Dinners } from './useDinners';
import type { Recipes } from './useRecipes';
import { isWall } from './wall';

/** An event of a linked calendar. Nobody can change it, but each person can say that they do not go. */
export function LinkedSheet({ event, categories, onGoing, onClose }: { event: CalEvent; categories: Category[]; onGoing: (person: string, goes: boolean) => void; onClose: () => void }) {
  const people = useContext(PeopleContext);
  const { name, who, out, hasMoved } = event.linked!;
  return (
    <Sheet key="card" kind="card" title={event.title} onClose={onClose}>
      <Details event={event} categories={categories} />
      <p className="quiet">From {name}</p>
      <div className="options going">{who.map((id) => {
        const goes = !out.includes(id);
        const person = people.find((p) => p.id === id);
        return <button key={id} aria-pressed={goes} onClick={() => onGoing(id, !goes)}>{person && <Badge person={person} />}{person ? `${person.name} is` : 'We are'} {goes ? 'going' : 'not going'}</button>;
      })}</div>
      {hasMoved && <p role="status">Moved since you chose. Check the new time.</p>}
    </Sheet>
  );
}

/** What each event says: when, what kind, whose, where and the notes. */
function Details({ event, categories }: { event: CalEvent; categories: Category[] }) {
  const category = categories.find((c) => c.colorId === event.colorId)?.name;
  return (
    <>
      <p className="detail"><b>{whenText(event)}</b></p>
      {category && !event.linked && <p className="detail"><i style={{ background: colorOf(event.colorId).dot }} />{category}</p>}
      {!event.linked && <PeopleNames ids={event.people} />}
      {event.location && <Where location={event.location} />}
      {event.notes && <p className="detail notes">{event.notes}</p>}
    </>
  );
}

interface Props {
  backend: Backend;
  online: boolean;
  categories: Category[];
  /** null = add a new event on `day`. */
  event: CalEvent | null;
  day: Day;
  /** The hour that a person tapped in the day view, and whose column it was. */
  at: { time: string; people: string[] } | undefined;
  today: Day;
  /** The family's town: places near it come first. */
  near: PlaceSearch['near'];
  /** A new item starts as a dinner. A person can change it to an event, and back. */
  asDinner: boolean;
  plan: Dinners;
  recipes: Recipes;
  /** For a grocery run: how many items are left in its list. */
  run?: { left: number; onOpen: () => void };
  onClose: () => void;
  /** After a save, with the people and the time of the event. */
  onChanged: (people: string[], event: RunTime) => void;
  onDeleted: (id: string) => void;
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Step = 'details' | 'edit-which' | 'delete-which' | 'form';

export function EventSheet({ backend, online, categories, event, day, at, today, near, asDinner, plan, recipes, run: grocery, onClose, onChanged, onDeleted }: Props) {
  const [step, setStep] = useState<Step>(event ? 'details' : 'form');
  const [form, setForm] = useState<EventForm>(() => (event ? formFromEvent(event) : newForm(day, new Date(), at)));
  // The form before a person changed it.
  const [start, setStart] = useState(form);
  const [isDinner, setIsDinner] = useState(asDinner);
  const [link, setLink] = useState('');
  // Set when the whole series is being edited.
  const [series, setSeries] = useState<CalEvent | null>(null);
  const [id] = useState(() => event?.id ?? newEventId());
  const [busy, setBusy] = useState(false);
  // The address of a tapped place is on its way.
  const [waits, setWaits] = useState(false);
  const [error, setError] = useState('');
  useUnsaved([form, link], [start, '']);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  }

  const editSeries = () =>
    run(async () => {
      const found = await backend.getEvent(event!.seriesId!);
      setSeries(found);
      // The tapped date can have other people than its series.
      const whole = { ...formFromEvent(event!), people: found.people ?? [], repeat: found.repeat };
      setForm(whole);
      setStart(whole);
      setStep('form');
    });

  const save = () =>
    run(async () => {
      const saved = series ? toSeriesForm(form, event!, series) : form;
      const problem = formProblem(saved);
      if (problem) throw new Error(problem);
      const draft = toDraft(saved, Intl.DateTimeFormat().resolvedOptions().timeZone);
      // Send the repeat rule only when it must change: a new rule replaces the old one.
      // Google writes the end of the repeats in another way for an all-day event.
      const moved = series && (form.startDay !== formFromEvent(event!).startDay || form.allDay !== series.allDay);
      if (event && !moved && isSameRepeat(form.repeat, (series ?? event).repeat)) delete draft.repeat;
      const target = series?.id ?? id;
      await backend.saveEvent({ id: target, isNew: !event, draft });
      onChanged(form.people, { ...draft, id: target });
    });

  const remove = (target: string) =>
    run(async () => {
      await backend.deleteEvent(target);
      onDeleted(target);
    });

  const alert = error && <p className="banner" role="alert">{error}</p>;

  const what = !event && (
    <div className="group segmented" role="group" aria-label="What to add">
      {([['Event', false], ['Dinner', true]] as const).map(([label, value]) => (
        <button key={label} aria-pressed={isDinner === value} disabled={busy} onClick={() => { setIsDinner(value); setError(''); }}>{label}</button>
      ))}
    </div>
  );
  if (step === 'form' && isDinner) {
    const chosen = { day: form.startDay, plan, name: form.title, link };
    return (
      <Sheet
        key="panel"
        title="New dinner"
        onClose={onClose}
        action={<button className="primary" disabled={!plan.dinners} onClick={() => {
          const problem = saveDinner({ ...chosen, today, recipes, online });
          if (problem) setError(problem);
          else onClose();
        }}>Save</button>}
      >
        {what}
        {alert}
        <div className="field" role="group" aria-label="Day">Day
          <div className="when-row"><DateField label="Day" value={form.startDay} onChange={(d) => setForm(moveStart(form, d, form.startTime))} /></div>
        </div>
        <DinnerFields {...chosen} onName={(title) => setForm({ ...form, title })} onLink={setLink} />
      </Sheet>
    );
  }
  if (step === 'form') {
    return (
      <Sheet
        key="panel"
        title={!event ? 'New event' : series ? 'Edit whole series' : 'Edit event'}
        onClose={onClose}
        action={<button className="primary" disabled={busy || waits || !online} onClick={save}>{busy ? 'Saving…' : online ? 'Save' : 'Offline'}</button>}
      >
        {what}
        {alert}
        <FormFields backend={backend} near={near} onWait={setWaits} form={form} setForm={setForm} categories={categories} series={series} tapped={event} canRepeat={!(event?.seriesId && !series) && !grocery} />
      </Sheet>
    );
  }

  if (step === 'delete-which') {
    return (
      <Sheet key="ask" kind="ask" title={`Delete ${event!.title}?`} onClose={() => setStep('details')}>
        {alert}
        <p className="detail">{whenText(event!)}</p>
        <div className="answers" role="group" aria-label="Confirm delete">
          {event!.seriesId ? (
            <>
              <button className="danger" disabled={busy || !online} onClick={() => remove(event!.id)}>Delete just this one</button>
              <button className="danger" disabled={busy || !online} onClick={() => remove(event!.seriesId!)}>Delete whole series, past and future</button>
            </>
          ) : (
            <button className="danger" disabled={busy || !online} onClick={() => remove(event!.id)}>Yes, delete it</button>
          )}
          <button disabled={busy} onClick={() => setStep('details')}>Keep it</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      key="card"
      kind="card"
      title={event!.title}
      onClose={onClose}
      action={step === 'details' && (
        <div className="row">
          <button disabled={!online} onClick={() => setStep(event!.seriesId ? 'edit-which' : 'form')}>Edit</button>
          <button className="lose" disabled={!online} onClick={() => setStep('delete-which')}>Delete</button>
        </div>
      )}
    >
      {alert}
      <Details event={event!} categories={categories} />
      {grocery && <div className="row"><button className="primary" onClick={grocery.onOpen}>Open list ({grocery.left} left)</button></div>}
      {event!.seriesId && <RepeatLine backend={backend} id={event!.seriesId} />}
      {step === 'edit-which' && (
        <div className="row" role="group" aria-label="What to edit">
          <button className="primary" disabled={busy || !online} onClick={() => setStep('form')}>Just this one</button>
          <button className="primary" disabled={busy || !online} onClick={editSeries}>Whole series</button>
          <button disabled={busy} onClick={() => setStep('details')}>Back</button>
        </div>
      )}
    </Sheet>
  );
}

function whenText(event: CalEvent) {
  const { first, last } = eventDays(event);
  const days = first === last ? longDay(first) : `${longDay(first)} to ${longDay(last)}`;
  if (event.allDay) return `${days}, all day`;
  return `${days}, ${timeRange(event)}`;
}

/** The wall never opens another site: its browser has no way back. */
function Where({ location }: { location: string }) {
  const link = isWall() ? null : mapLink(location);
  return link ? <a className="detail map-link" href={link} target="_blank" rel="noreferrer">{location}</a> : <p className="detail">{location}</p>;
}

/** The list of events does not have the pattern, so this asks for it. With no answer, the word "Repeats" is still true. */
function RepeatLine({ backend, id }: { backend: Backend; id: string }) {
  const [text, setText] = useState('');
  useEffect(() => {
    let isOpen = true;
    backend.getEvent(id).then((found) => {
      if (isOpen && isRule(found.repeat)) setText(repeatText(found.repeat, formFromEvent(found).startDay));
    }, () => {});
    return () => { isOpen = false; };
  }, [backend, id]);
  return <p className="quiet">{text ? `Repeats ${text[0]!.toLowerCase()}${text.slice(1)}` : 'Repeats'}</p>;
}

function FormFields({ backend, near, onWait, form, setForm, categories, series, tapped, canRepeat }: {
  backend: Backend; near: PlaceSearch['near']; onWait: (waits: boolean) => void; form: EventForm; setForm: (f: EventForm) => void; categories: Category[]; series: CalEvent | null; tapped: CalEvent | null; canRepeat: boolean;
}) {
  const set = (change: Partial<EventForm>) => setForm({ ...form, ...change });
  // Moving a pattern such as "every Tuesday and Thursday" to another day would break it.
  const fixedDay = form.repeat === 'custom' || (series !== null && isPattern(form.repeat));
  return (
    <>
      <label className="field">Title
        <input value={form.title} maxLength={300} enterKeyHint="done" onChange={(e) => set({ title: e.target.value })} />
      </label>
      <div className="field"><button className="toggle" role="switch" aria-checked={form.allDay} onClick={() => set({ allDay: !form.allDay })}>All day<b>{form.allDay ? 'Yes' : 'No'}</b></button></div>
      <div className="field" role="group" aria-label="Starts">Starts
        <div className="when-row">
          <DateField label="Start date" value={form.startDay} disabled={fixedDay} onChange={(d) => setForm(moveStart(form, d, form.startTime))} />
          {!form.allDay && <TimeField label="Start time" value={form.startTime} onChange={(t) => setForm(moveStart(form, form.startDay, t))} />}
        </div>
      </div>
      <div className="field" role="group" aria-label="Ends">Ends
        <div className="when-row">
          <DateField label="End date" value={form.endDay} disabled={fixedDay} onChange={(endDay) => set({ endDay })} />
          {!form.allDay && <TimeField label="End time" value={form.endTime} onChange={(endTime) => set({ endTime })} />}
        </div>
      </div>
      {canRepeat && (
        <RepeatFields
          value={form.repeat}
          first={series ? toSeriesForm(form, tapped!, series).startDay : form.startDay}
          before={series?.repeat ?? null}
          onChange={(repeat) => {
            // The first date of a series moves only when it is saved: the form shows the date that a person tapped.
            const day = series ? form.startDay : fitTo(repeat, form.startDay).day;
            setForm({ ...moveStart({ ...form, repeat: 'none' }, day, form.startTime), repeat });
          }}
        />
      )}
      <ColorChoice label="Category" categories={categories} value={form.colorId} onChange={(colorId) => set({ colorId })} />
      <Who nobody="Whole family" value={form.people} onChange={(people) => set({ people })} />
      <PlaceField backend={backend} near={near} value={form.location} onChange={(location) => set({ location })} onWait={onWait} />
      <label className="field">Notes
        <textarea rows={3} value={form.notes} maxLength={8000} onChange={(e) => set({ notes: e.target.value })} />
      </label>
    </>
  );
}
