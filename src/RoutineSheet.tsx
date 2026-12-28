import { useContext, useRef, useState, type ReactNode } from 'react';
import { EVERY_DAY, sameDays, SCHOOL_DAYS } from './chores';
import { DayButtons, SchoolDaysNote } from './Days';
import { useUnsaved } from './left';
import { newItemId } from './lists';
import { PeopleButtons, PeopleContext } from './People';
import { LETTER, pictureOf, PICTURES } from './pictures';
import { StepPicture } from './StepPicture';
import { MAX_STEPS, partName, type Routine, type Step } from './routines';
import { Sheet } from './Sheet';

const PARTS: Routine['part'][] = ['morning', 'afternoon', 'evening'];
const MAX_LETTERS = 60;

export function RoutineSheet({ routine, what, onClose, onSave, onRemove }: {
  routine: Routine | null;
  /** The choice between a chore and a routine, for a new one. */
  what: ReactNode;
  onClose: () => void; onSave: (fields: Omit<Routine, 'id' | 'createdAt'>) => void; onRemove: () => void;
}) {
  const everyone = useContext(PeopleContext);
  // A person who was removed has no column, so they cannot be the only one.
  const [people, setPeople] = useState(() => (routine?.people ?? []).filter((id) => everyone.some((p) => p.id === id && !p.removed)));
  const [part, setPart] = useState<Routine['part']>(routine?.part ?? 'morning');
  const [days, setDays] = useState(routine?.days ?? EVERY_DAY);
  const [choosing, setChoosing] = useState(!sameDays(days, EVERY_DAY) && !sameDays(days, SCHOOL_DAYS));
  const [steps, setSteps] = useState<Step[]>(routine?.steps ?? []);
  const [stars, setStars] = useState(routine?.stars ?? 1);
  const [text, setText] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useUnsaved([people, part, days, steps, stars, text]);

  // Words that wait in "Add a step" count too, so that Save loses nothing.
  const all = text.trim() ? [...steps, { id: newItemId(), text: text.trim(), picture: '' }] : steps;
  const ready = people.length > 0 && days.length > 0 && all.length > 0 && all.every((s) => s.text.trim());
  const change = (id: string, fields: Partial<Step>) => setSteps(steps.map((s) => (s.id === id ? { ...s, ...fields } : s)));
  const move = (from: number, to: number) => {
    const next = [...steps];
    next.splice(to, 0, ...next.splice(from, 1));
    setSteps(next);
  };
  const chooseDays = (value: number[]) => {
    setDays(value);
    setChoosing(false);
  };

  return (
    <Sheet
      title={routine ? 'Edit routine' : 'New routine'}
      onClose={onClose}
      action={<button className="primary" disabled={!ready} onClick={() => onSave({ people, part, days, stars, steps: all.map((s) => ({ ...s, text: s.text.trim() })) })}>Save</button>}
    >
      {what}
      <div className="field" role="group" aria-label="Who">Who
        {everyone.some((p) => !p.removed) ? <div className="options"><PeopleButtons value={people} onChange={setPeople} /></div> : <p>Add a person in Settings first.</p>}
      </div>
      <div className="field" role="group" aria-label="Part of the day">Part of the day
        <div className="options">{PARTS.map((value) => <button key={value} aria-pressed={part === value} onClick={() => setPart(value)}>{partName(value)}</button>)}</div>
      </div>
      <div className="field" role="group" aria-label="Days">Days
        <div className="options">
          <button aria-pressed={!choosing && sameDays(days, EVERY_DAY)} onClick={() => chooseDays(EVERY_DAY)}>Every day</button>
          <button aria-pressed={!choosing && sameDays(days, SCHOOL_DAYS)} onClick={() => chooseDays(SCHOOL_DAYS)}>School days</button>
          <button aria-pressed={choosing} onClick={() => setChoosing(true)}>Choose</button>
        </div>
        {choosing && <div className="options"><DayButtons value={days} onChange={setDays} /></div>}
        {people.length > 0 && sameDays(days, SCHOOL_DAYS) && <SchoolDaysNote people={people} />}
      </div>
      <div className="field" role="group" aria-label="Steps, in order">Steps, in order
        <ol className="routine-steps">
          {steps.map((step, i) => (
            <li key={step.id}>
              <div className="step-line">
                <StepPicture step={step} />
                <span>{step.text}</span>
                <button className="icon" aria-label={`Move ${step.text} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
                <button className="icon" aria-label={`Move ${step.text} down`} disabled={i === steps.length - 1} onClick={() => move(i, i + 1)}>↓</button>
                <button className="icon" aria-label={`Change ${step.text}`} aria-expanded={open === step.id} onClick={() => setOpen(open === step.id ? null : step.id)}>⋯</button>
              </div>
              {open === step.id && (
                <div className="step-form">
                  <label className="field">Step<input value={step.text} maxLength={MAX_LETTERS} onChange={(e) => change(step.id, { text: e.target.value })} /></label>
                  <div className="pictures" role="group" aria-label="Drawing">
                    {[LETTER, ...PICTURES].map((name) => (
                      <button
                        key={name}
                        aria-label={name === LETTER ? 'First letter' : name}
                        aria-pressed={(pictureOf(step) ?? LETTER) === name}
                        onClick={() => change(step.id, { picture: name })}
                      >
                        <StepPicture step={{ ...step, picture: name }} />
                      </button>
                    ))}
                  </div>
                  <div className="row"><button className="lose" onClick={() => setSteps(steps.filter((s) => s !== step))}>Remove step</button></div>
                </div>
              )}
            </li>
          ))}
        </ol>
        {steps.length < MAX_STEPS && (
          <form
            className="add-row"
            onSubmit={(e) => {
              e.preventDefault();
              setSteps(all);
              setText('');
              // Ready for the next step.
              field.current?.focus();
            }}
          >
            <input ref={field} aria-label="Add a step" placeholder="Add a step" maxLength={MAX_LETTERS} enterKeyHint="done" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
            <button>Add</button>
          </form>
        )}
      </div>
      {everyone.some((p) => p.kind === 'child' && people.includes(p.id)) && (
        <div className="field" role="group" aria-label="Stars when all steps are done">Stars when all steps are done
          <div className="options">{[0, 1, 2, 3].map((n) => <button key={n} aria-pressed={stars === n} onClick={() => setStars(n)}>{n}</button>)}</div>
        </div>
      )}
      {routine && <div className="row"><button className="lose" onClick={onRemove}>Remove routine</button></div>}
    </Sheet>
  );
}
