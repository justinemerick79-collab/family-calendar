import { messageOf } from './backend';
import { useContext, useEffect, useState } from 'react';
import type { CalEvent, PlaceSearch } from '../functions/src/types';
import type { Backend } from './backend';
import { ageOn, birthdayDraft, birthdayForm, birthdayProblem, nextBirthday, type BirthdayForm } from './birthdays';
import { BirthdayFields, RemindChoice } from './BirthdayFields';
import { colorOf, SHOW_CATEGORIES, type Category } from './categories';
import { CakeIcon } from './Icons';
import { countText, isChoreTime } from './choreTime';
import { ColorChoice } from './ColorChoice';
import { canCount, daysText, planId, type Plan } from './coming';
import { daysBetween, eventDays, formFromEvent, formProblem, longDay, moveStart, newForm, timeRange, toDraft, toSeriesForm, type Day, type EventForm, timeZone } from './dates';
import { DinnerFields, saveDinner } from './DinnerPlan';
import { IdeasSheet } from './Ideas';
import type { RunTime } from './grocery';
import { useUnsaved } from './left';
import { newEventId } from './lists';
import { Badge, PeopleContext, PeopleNames, Who } from './People';
import { DateField, TimeField } from './Pickers';
import { PlaceField } from './PlaceField';
import { mapLink } from './places';
import { fitTo, isPattern, isRule, isSameRepeat, repeatText } from './repeat';
import { ChoreTimeContext } from './useChoreTime';
import { RepeatFields } from './RepeatFields';
import { Sheet } from './Sheet';
import type { MealKind } from './dinners';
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
  const category = SHOW_CATEGORIES && categories.find((c) => c.colorId === event.colorId)?.name;
  return (
    <>
      <p className="detail"><b>{whenText(event)}</b></p>
      {category && !event.linked && <p className="detail"><i style={{ background: colorOf(event.colorId).dot }} />{category}</p>}
      {!event.linked && <PeopleNames ids={event.people} />}
      {event.birthday && <AgeLine event={event} />}
      {event.location && <Where location={event.location} />}
      {event.notes && <p className="detail notes">{event.notes}</p>}
    </>
  );
}

function AgeLine({ event }: { event: CalEvent }) {
  const age = ageOn(event.birthday, eventDays(event).first);
  return <p className="detail cake"><CakeIcon />{age ? `Turns ${age}` : 'Birthday'}</p>;
}

interface Props {
  backend: Backend;
  online: boolean;
  categories: Category[];
  /** null = add a new event on `day`. */
  tapped: CalEvent | null;
  /** The event is from a copy that can be an hour old, so an edit reads it again first. */
  isCopy: boolean;
  day: Day;
  /** The hour that a person tapped in the day view, and whose column it was. */
  at: { time: string; people: string[] } | undefined;
  today: Day;
  /** The family's town: places near it come first. */
  near: PlaceSearch['near'];
  onTasks: () => void;
  /** Opens a timer of a recipe step, for a recipe that the ideas window shows. */
  onTimer: (id: string) => void;
  /** A new item starts as this meal. A person can change it to an event, and back. */
  asMeal: MealKind | undefined;
  /** The recipe that a person wants to plan, from the recipe bank. */
  mealName?: string | undefined;
  plan: Dinners;
  recipes: Recipes;
  /** For a grocery run: how many items are left in its list. */
  run?: { left: number; onOpen: () => void };
  /** What the family added to this event, such as gift ideas. */
  counted: Plan | undefined;
  /** "All set" for a day, or null to take it back. */
  onDone: (id: string, day: Day | null) => void;
  onClose: () => void;
  /** After a save, with the people and the time of the event. `plan` is there if the event counts its days, or did before. */
  onChanged: (people: string[], event: RunTime, plan?: Omit<Plan, 'doneFor'>) => void;
  /** `plan` = as for a save, for one date of a series that stays. */
  onDeleted: (id: string, plan?: string) => void;
}


type Step = 'details' | 'edit-which' | 'delete-which' | 'form';

export function EventSheet({ backend, online, categories, tapped, isCopy, day, at, today, near, onTasks, onTimer, asMeal, mealName, plan, recipes, run: grocery, counted, onDone, onClose, onChanged, onDeleted }: Props) {
  const [event, setEvent] = useState(tapped);
  const [step, setStep] = useState<Step>(event ? 'details' : 'form');
  const [form, setForm] = useState<EventForm>(() => (event ? formFromEvent(event) : newForm(day, new Date(), at)));
  // The form before a person changed it.
  const [start, setStart] = useState(form);
  const [what, setWhat] = useState<'event' | 'meal' | 'birthday' | 'chores'>(asMeal ? 'meal' : 'event');
  const [kind, setKind] = useState<MealKind>(asMeal ?? 'dinner');
  // A chore time is for everyone and on one day, so its form is shorter.
  const forChores = what === 'chores' || Boolean(event && isChoreTime(event));
  const { count } = useContext(ChoreTimeContext);
  // The parts of a birthday that an event does not have. Its name, day and color are in `form`.
  const [birth, setBirth] = useState<Pick<BirthdayForm, 'year' | 'remind'>>({ year: '', remind: 14 });
  const [birthStart, setBirthStart] = useState(birth);
  const [gifts, setGifts] = useState('');
  const [giftsStart, setGiftsStart] = useState('');
  // The meal that a person chose in the form of a meal: a name or a link. The letters in its field are the title of the form.
  const [picked, setPicked] = useState(mealName ?? '');
  const [ideasFor, setIdeasFor] = useState<string | null>(null);
  // Set when the whole series is being edited.
  const [series, setSeries] = useState<CalEvent | null>(null);
  const [id] = useState(() => event?.id ?? newEventId());
  const [busy, setBusy] = useState(false);
  // The address of a tapped place is on its way.
  const [waits, setWaits] = useState(false);
  const [error, setError] = useState('');
  useUnsaved([form, picked, gifts, birth], [start, mealName ?? '', giftsStart, birthStart]);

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

  const edit = () =>
    run(async () => {
      if (isCopy) {
        const found = await backend.getEvent(event!.id);
        setEvent(found);
        setForm(formFromEvent(found));
        setStart(formFromEvent(found));
      }
      setStep(event!.seriesId ? 'edit-which' : 'form');
    });

  const editSeries = () =>
    run(async () => {
      const found = await backend.getEvent(event!.seriesId!);
      setSeries(found);
      // The tapped date can have other people than its series.
      const whole = { ...formFromEvent(event!), people: found.people ?? [], remind: found.remind ?? null, repeat: found.repeat };
      setForm(whole);
      setStart(whole);
      setStep('form');
    });

  /** Gift ideas go along only if a person changed them here, so a save cannot remove those of another device. The wall never sends them. */
  const planFor = (id: string) => ({ id, ...(what === 'birthday' && gifts !== giftsStart && { gifts: gifts.trim() }) });

  // A birthday has no question about one date: all years change.
  const editBirthday = () =>
    run(async () => {
      const found = await backend.getEvent(planId(event!));
      const { name, day, year, remind } = birthdayForm(found, nextBirthday(eventDays(event!).first, today));
      const whole = { ...formFromEvent(found), title: name, startDay: day, remind };
      setSeries(found);
      setBirth({ year, remind });
      setBirthStart({ year, remind });
      setForm(whole);
      setStart(whole);
      setGifts(counted?.gifts ?? '');
      setGiftsStart(counted?.gifts ?? '');
      setWhat('birthday');
      setStep('form');
    });

  const birthday: BirthdayForm = { name: form.title, day: form.startDay, colorId: form.colorId, ...birth };
  const before = start.startDay;
  const saveBirthday = () =>
    run(async () => {
      const problem = birthdayProblem(birthday, today, before);
      if (problem) throw new Error(problem);
      const draft = birthdayDraft(birthday, today, timeZone(), before, series ?? undefined);
      const target = series?.id ?? id;
      await backend.saveEvent({ id: target, isNew: !event, draft });
      onChanged([], { ...draft, id: target }, planFor(target));
    });

  const save = () =>
    run(async () => {
      const whole = forChores ? { ...form, title: form.title.trim() || 'Chore time', allDay: false, endDay: form.startDay, people: [], location: '', remind: null } : form;
      const saved = series ? toSeriesForm(whole, event!, series) : whole;
      const problem = formProblem(saved);
      if (problem) throw new Error(problem);
      const draft = toDraft(saved, timeZone());
      // Only a new one gets the mark. Later saves leave it alone.
      if (what === 'chores') draft.list = 'chores';
      // Send the repeat rule only when it must change: a new rule replaces the old one.
      // Google writes the end of the repeats in another way for an all-day event.
      const moved = series && (form.startDay !== formFromEvent(event!).startDay || form.allDay !== series.allDay);
      if (event && !moved && isSameRepeat(form.repeat, (series ?? event).repeat)) delete draft.repeat;
      const target = series?.id ?? id;
      const remind = canCount(form.repeat) ? form.remind : null;
      const had = (series ?? event)?.remind;
      // One date of a series counts as its series does. A pattern that the app does not know stays as it is.
      if (event?.seriesId && !series || form.repeat === 'custom' || remind === (had ?? null)) delete draft.remind;
      else draft.remind = remind;
      await backend.saveEvent({ id: target, isNew: !event, draft });
      onChanged(form.people, { ...draft, id: target }, had || remind ? planFor(event ? planId(event) : id) : undefined);
    });

  const remove = (target: string) =>
    run(async () => {
      await backend.deleteEvent(target);
      onDeleted(target, event!.remind && target !== planId(event!) ? planId(event!) : undefined);
    });

  const alert = error && <p className="banner" role="alert">{error}</p>;

  const choice = !event && (
    <div className="group segmented" role="group" aria-label="What to add">
      {([['Event', 'event'], ['Meal', 'meal'], ['Birthday', 'birthday'], ['Chore time', 'chores']] as const).map(([label, value]) => (
        <button key={label} aria-pressed={what === value} disabled={busy} onClick={() => { setWhat(value); setError(''); }}>{label}</button>
      ))}
    </div>
  );
  if (step === 'form' && what === 'meal') {
    const chosen = { day: form.startDay, kind, today, plan, recipes };
    return (
      <Sheet
        key="panel"
        title="New meal"
        onClose={onClose}
        action={<button className="primary" disabled={!plan.dinners} onClick={() => {
          const problem = saveDinner({ ...chosen, name: picked || form.title, online });
          if (problem) setError(problem);
          else onClose();
        }}>Save</button>}
      >
        {/* From the Meals screen a person said already that it is a meal. */}
        {!asMeal && choice}
        {alert}
        <DinnerFields {...chosen} onDay={(d) => setForm(moveStart(form, d, form.startTime))} onKind={setKind} text={form.title} onText={(title) => setForm({ ...form, title })} picked={picked} onPick={setPicked}
          onIdeas={online && !isWall() ? setIdeasFor : undefined} />
        {ideasFor !== null && <IdeasSheet backend={backend} plan={plan} recipes={recipes} today={today} start={ideasFor} onTimer={onTimer} onClose={() => setIdeasFor(null)} onSaved={(_id: string, name: string) => { setIdeasFor(null); setPicked(name); }} />}
      </Sheet>
    );
  }
  const saveButton = (onSave: () => void) => <button className="primary" disabled={busy || waits || !online} onClick={onSave}>{busy ? 'Saving…' : online ? 'Save' : 'Offline'}</button>;
  if (step === 'form' && what === 'birthday') {
    return (
      <Sheet key="panel" title={event ? 'Edit birthday' : 'New birthday'} onClose={onClose} action={saveButton(saveBirthday)}>
        {choice}
        {alert}
        <BirthdayFields
          form={birthday}
          gifts={gifts}
          today={today}
          before={before}
          categories={categories}
          onChange={({ name = form.title, day = form.startDay, colorId = form.colorId, ...change }) => {
            setForm({ ...moveStart(form, day, form.startTime), title: name, colorId });
            setBirth({ ...birth, ...change });
          }}
          onGifts={setGifts}
        />
      </Sheet>
    );
  }
  if (step === 'form') {
    return (
      <Sheet
        key="panel"
        title={forChores ? (!event ? 'New chore time' : series ? 'Edit all chore times' : 'Edit chore time') : !event ? 'New event' : series ? 'Edit whole series' : 'Edit event'}
        onClose={onClose}
        action={saveButton(save)}
      >
        {choice}
        {alert}
        <FormFields forChores={forChores} backend={backend} near={near} onWait={setWaits} form={form} setForm={setForm} categories={categories} series={series} tapped={event} canRepeat={!(event?.seriesId && !series) && !grocery} />
      </Sheet>
    );
  }

  if (step === 'delete-which') {
    return (
      <Sheet key="ask" kind="ask" title={`Delete ${event!.title}?`} onClose={() => setStep('details')}>
        {alert}
        <p className="detail">{whenText(event!)}</p>
        <div className="answers" role="group" aria-label="Confirm delete">
          {event!.birthday ? (
            <button className="danger" disabled={busy || !online} onClick={() => remove(planId(event!))}>Yes, all years</button>
          ) : event!.seriesId ? (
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
          <button disabled={busy || !online} onClick={() => void (event!.birthday ? editBirthday() : edit())}>Edit</button>
          <button className="lose" disabled={!online} onClick={() => setStep('delete-which')}>Delete</button>
        </div>
      )}
    >
      {alert}
      <Details event={event!} categories={categories} />
      {isChoreTime(event!) && (
        <>
          {eventDays(event!).first === today && countText(count) && <p className="detail">{countText(count)}</p>}
          <div className="row"><button className="primary" onClick={onTasks}>Open tasks</button></div>
        </>
      )}
      {grocery && <div className="row"><button className="primary" onClick={grocery.onOpen}>Open list ({grocery.left} left)</button></div>}
      {event!.birthday && !isWall() && counted?.gifts && <div className="detail"><b>Gift ideas</b><p className="notes">{counted.gifts}</p></div>}
      <DaysLeft event={event!} today={today} doneFor={counted?.doneFor} onDone={(d) => onDone(planId(event!), d)} />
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

/** For a counted event that is still to come. */
function DaysLeft({ event, today, doneFor, onDone }: { event: CalEvent; today: Day; doneFor: Day | null | undefined; onDone: (day: Day | null) => void }) {
  const { first } = eventDays(event);
  const days = daysBetween(today, first);
  if (!event.remind || days <= 0) return null;
  const isDone = doneFor === first;
  const text = daysText(days);
  return (
    <>
      <p className="detail">{text[0]!.toUpperCase()}{text.slice(1)}{isDone && ' · All set'}</p>
      <div className="row"><button className={isDone ? '' : 'primary'} onClick={() => onDone(isDone ? null : first)}>{isDone ? 'Remind us again' : 'All set'}</button></div>
    </>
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

function FormFields({ forChores, backend, near, onWait, form, setForm, categories, series, tapped, canRepeat }: {
  forChores: boolean; backend: Backend; near: PlaceSearch['near']; onWait: (waits: boolean) => void; form: EventForm; setForm: (f: EventForm) => void; categories: Category[]; series: CalEvent | null; tapped: CalEvent | null; canRepeat: boolean;
}) {
  const set = (change: Partial<EventForm>) => setForm({ ...form, ...change });
  // Moving a pattern such as "every Tuesday and Thursday" to another day would break it.
  const fixedDay = form.repeat === 'custom' || (series !== null && isPattern(form.repeat));
  return (
    <>
      <label className="field">Title
        <input value={form.title} placeholder={forChores ? 'Chore time' : undefined} maxLength={300} enterKeyHint="done" onChange={(e) => set({ title: e.target.value })} />
      </label>
      {!forChores && <div className="field"><button className="toggle" role="switch" aria-checked={form.allDay} onClick={() => set({ allDay: !form.allDay })}>All day<b>{form.allDay ? 'Yes' : 'No'}</b></button></div>}
      <div className="field" role="group" aria-label="Starts">Starts
        <div className="when-row">
          <DateField label="Start date" value={form.startDay} disabled={fixedDay} onChange={(d) => setForm(moveStart(form, d, form.startTime))} />
          {(forChores || !form.allDay) && <TimeField label="Start time" value={form.startTime} onChange={(t) => setForm(moveStart(form, form.startDay, t))} />}
        </div>
      </div>
      <div className="field" role="group" aria-label="Ends">Ends
        <div className="when-row">
          {!forChores && <DateField label="End date" value={form.endDay} disabled={fixedDay} onChange={(endDay) => set({ endDay })} />}
          {(forChores || !form.allDay) && <TimeField label="End time" value={form.endTime} onChange={(endTime) => set({ endTime })} />}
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
      {SHOW_CATEGORIES && <ColorChoice label="Category" categories={categories} value={form.colorId} onChange={(colorId) => set({ colorId })} />}
      {!forChores && canRepeat && canCount(form.repeat) && <RemindChoice label="Count the days" always value={form.remind} onChange={(remind) => set({ remind })} />}
      {!forChores && <Who nobody="Whole family" value={form.people} onChange={(people) => set({ people })} />}
      {!forChores && <PlaceField backend={backend} near={near} value={form.location} onChange={(location) => set({ location })} onWait={onWait} />}
      <label className="field">Notes
        <textarea rows={3} value={form.notes} maxLength={8000} onChange={(e) => set({ notes: e.target.value })} />
      </label>
    </>
  );
}
